"""Rebuild the Flow Matching chapter's teaching trace on CPU.
Run: python record_flow.py pusht_cchi_v7_replay.zarr.zip trace.json
Recorded with Python 3.12, torch 2.8.0+cpu, numpy 2.5.5, numcodecs 0.15.1,
gym-pusht 0.1.5, gymnasium 1.1.1 and pymunk 6.6.0.
"""
import argparse
import hashlib
import json
import os
import zipfile
from pathlib import Path

os.environ.setdefault("SDL_VIDEODRIVER", "dummy")
os.environ.setdefault("PYGAME_HIDE_SUPPORT_PROMPT", "1")

import gymnasium as gym
import gym_pusht  # Registers the Push-T environment.
import numpy as np
import torch
from numcodecs import blosc
from torch import nn

HORIZON, STEPS, SCALE = 16, 8, 70
HELD_OUT, FRAME = 14, 43  # Zero-based episode and frame.
CHECKPOINTS = (0, 100, 500, 1500, 4000)
ARCHIVE_SHA = "ccb0f35b5749f510ec9d41b9281c5bc0ddf8516576d3a6a24be948f6de9c0942"


def read_array(archive, name):
    meta = json.loads(archive.read(name + "/.zarray"))
    count, *tail = meta["shape"]
    stride = meta["chunks"][0]
    chunks = []
    for index in range((count + stride - 1) // stride):
        key = str(index) + ".0" * len(tail)
        raw = blosc.decompress(archive.read(name + "/" + key))
        chunks.append(np.frombuffer(raw, dtype=meta["dtype"]).reshape(-1, *tail))
    return np.concatenate(chunks)[:count]


def context(states):
    # Two observations; encode orientation continuously across the angle wrap.
    return np.concatenate(((states[..., :4] - 256) / 128,
                           np.sin(states[..., 4:5]), np.cos(states[..., 4:5])), axis=-1)


class Velocity(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(nn.Linear(32 + 12 + 1, 192), nn.SiLU(),
                                 nn.Linear(192, 192), nn.SiLU(), nn.Linear(192, 32))

    def forward(self, x, t, obs):
        return self.net(torch.cat((x, t, obs), dim=-1)) - x


def training_windows(ends):
    examples = []
    for i, (start, end) in enumerate(zip(np.r_[0, ends[:-1]], ends)):
        if i != HELD_OUT:
            examples.extend(range(start + 1, end - HORIZON + 1))
    return np.array(examples)


def training_distribution(states, actions, ends):
    idx = training_windows(ends)
    dot = 8
    # Offset in tabletop units, using the same fingertip origin as the model.
    demo_x = (actions[idx + dot - 1, 0] - states[idx, 0]).astype(float)
    noise_x = np.random.default_rng(73).normal(0, SCALE, len(idx))
    bound = int(np.ceil(max(abs(noise_x).max(), abs(demo_x).max()) / 100)) * 100
    edges = np.arange(-bound, bound + 1, 20)
    counts = []
    for t in np.linspace(0, 1, 21):
        mixed = (1 - t) * noise_x + t * demo_x
        bins, _ = np.histogram(mixed, bins=edges)
        assert bins.sum() == len(idx)
        counts.append(bins.tolist())

    examples = []
    # Select real pairs with nearby midpoints and opposite target velocities.
    for a, b in [(-45, 65), (65, -45)]:
        j = np.argmin((noise_x - a)**2 + (demo_x - b)**2)
        episode = int(np.searchsorted(ends, idx[j], side="right"))
        start = ends[episode - 1] if episode else 0
        examples.append({"noise": float(noise_x[j]), "demo": float(demo_x[j]),
                         "episode": episode + 1, "frame": int(idx[j] - start)})
    return {"dot": dot, "windows": len(idx), "edges": edges.tolist(),
            "counts": counts, "pairs": examples}


def window_tensors(states, actions, idx):
    obs = torch.tensor(context(states[np.stack((idx-1, idx), axis=1)]).reshape(-1, 12)).float()
    clean = actions[idx[:, None] + np.arange(HORIZON)] - states[idx, None, :2]
    clean = torch.tensor(clean.reshape(-1, 32) / SCALE).float()
    return obs, clean


def train(states, actions, ends, on_checkpoint=None):
    obs, clean = window_tensors(states, actions, training_windows(ends))
    model = Velocity()
    optim = torch.optim.AdamW(model.parameters(), lr=0.001)
    if on_checkpoint:
        on_checkpoint(0, model)
    for update in range(1, CHECKPOINTS[-1] + 1):
        batch = torch.randint(len(obs), (192,))
        demo = clean[batch]
        noise = torch.randn_like(demo)
        time = torch.rand(len(batch), 1)
        mixed = (1 - time) * noise + time * demo
        predicted = model(mixed, time, obs[batch])
        loss = (predicted - (demo - noise)).square().mean()
        optim.zero_grad()
        loss.backward()
        optim.step()
        if on_checkpoint and update in CHECKPOINTS:
            on_checkpoint(update, model)
    return model.eval()


def noise(seed):
    return torch.randn((1, 32), generator=torch.Generator().manual_seed(seed))


@torch.inference_mode()
def evaluate_training_pairs(model, states, actions, ends, distribution):
    """Score dot 8 with the same full-chunk inputs and units used during training."""
    times = torch.linspace(0, 1, len(distribution["counts"])).reshape(-1, 1)
    x_component = 2 * (distribution["dot"] - 1)
    distribution["velocityScale"] = SCALE
    for pair in distribution["pairs"]:
        episode = pair["episode"] - 1
        start = int(ends[episode - 1]) if episode else 0
        frame = start + pair["frame"]
        offsets = actions[frame:frame + HORIZON] - states[frame, :2]
        assert np.isclose(offsets.reshape(-1)[x_component], pair["demo"])
        demo = torch.tensor(offsets.reshape(1, -1) / SCALE).float()
        # Fix the other 31 noise coordinates for every evaluation of this window.
        source = noise(frame)
        source[0, x_component] = pair["noise"] / SCALE
        recent = context(states[frame - 1:frame + 1])
        observation = torch.tensor(recent.reshape(1, -1)).float().expand(len(times), -1)
        draft = (1 - times) * source + times * demo
        prediction = model(draft, times, observation)
        squared_errors = (prediction - (demo - source)).square()
        pair["predictedX"] = rounded(prediction[:, x_component].numpy() * SCALE, 6)
        pair["chunkMSE"] = rounded(squared_errors.mean(dim=1).numpy(), 8)


def train_with_progress(states, actions, ends, distribution):
    start, end = ends[HELD_OUT - 1:HELD_OUT + 1]
    idx = np.arange(start + 1, end - HORIZON + 1)
    obs, demo = window_tensors(states, actions, idx)
    # A separate generator keeps both the test questions and training RNG fixed.
    seed = 8402
    source = torch.randn(demo.shape, generator=torch.Generator().manual_seed(seed))
    flow_times = [0.125, 0.375, 0.625, 0.875]
    times = torch.tensor(flow_times).reshape(1, -1, 1)
    drafts = ((1 - times) * source[:, None] + times * demo[:, None]).reshape(-1, 32)
    times = times.reshape(-1, 1).repeat(len(idx), 1)
    obs = obs.repeat_interleave(len(flow_times), dim=0)
    targets = (demo - source).repeat_interleave(len(flow_times), dim=0)
    checkpoints = []

    @torch.inference_mode()
    def record(update, model):
        predictions = model(drafts, times, obs)
        held_out_mse = (predictions - targets).square().mean().item()
        evaluate_training_pairs(model, states, actions, ends, distribution)
        pairs = [{"predictedX": p["predictedX"], "chunkMSE": p["chunkMSE"]}
                 for p in distribution["pairs"]]
        checkpoints.append({"updates": update, "heldOutMSE": round(held_out_mse, 8), "pairs": pairs})

    model = train(states, actions, ends, on_checkpoint=record)
    distribution["trainingProgress"] = {"episode": HELD_OUT + 1, "windows": len(idx),
                                        "flowTimes": flow_times, "noiseSeed": seed,
                                        "checkpoints": checkpoints}
    return model


@torch.inference_mode()
def sample(model, recent, seed, steps=STEPS):
    x = noise(seed)
    obs = torch.tensor(context(np.asarray(recent)).reshape(1, 12)).float()
    origin = recent[-1][:2]
    frames = []
    for i in range(steps + 1):
        frames.append((x.numpy().reshape(HORIZON, 2) * SCALE + origin).copy())
        if i < steps:
            x = x + model(x, torch.tensor([[i / steps]]), obs) / steps
    return frames


def rounded(array, places=3):
    return np.asarray(array, dtype=float).round(places).tolist()


def replay(model, states, actions, horizon, *, steps=STEPS, moves=HORIZON):
    env = gym.make("gym_pusht/PushT-v0", obs_type="state")
    try:
        reset = states[0].astype(float).copy()
        first, _ = env.reset(seed=0, options={"reset_to_state": reset})
        reset[2:4] += states[0, 2:4] - first[2:4]
        state, _ = env.reset(seed=0, options={"reset_to_state": reset})
        seen = [state]
        for command in actions[:FRAME]:
            state, _, done, truncated, _ = env.step(command)
            assert not (done or truncated)
            seen.append(state)
        np.testing.assert_allclose(seen, states[:FRAME+1], atol=0.00004, rtol=0)
        samples = []
        space = env.unwrapped.space
        integrate = space.step

        def observe(dt):
            integrate(dt)
            samples.append(list(env.unwrapped.agent.position))

        space.step = observe
        rows = []
        for i in range(moves):
            if i % horizon == 0:
                frames = sample(model, seen[-2:], 859 + i, steps)
                if i == 0:
                    first_frames = frames
                plan = frames[-1]
            command = plan[i % horizon]
            samples.clear()
            state, _, done, truncated, _ = env.step(command)
            seen.append(state)
            assert len(samples) == 10
            np.testing.assert_array_equal(samples[-1], state[:2])
            rows.append({"command": rounded(command), "tip": rounded(samples, 5),
                         "block": rounded(state[2:], 6)})
            if done or truncated:
                break
        return first_frames, rows, seen[FRAME]
    finally:
        env.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    with args.dataset.open("rb") as source:
        if hashlib.file_digest(source, "sha256").hexdigest() != ARCHIVE_SHA:
            parser.error("Expected the Push-T teaching notebook's original replay ZIP.")
    with zipfile.ZipFile(args.dataset) as archive:
        states, actions, ends = [read_array(archive, key) for key in
                                 ("data/state", "data/action", "meta/episode_ends")]
    torch.manual_seed(2026)
    torch.set_num_threads(3)
    torch.use_deterministic_algorithms(True)
    distribution = training_distribution(states, actions, ends)
    model = train_with_progress(states, actions, ends, distribution)
    start, end = ends[HELD_OUT - 1:HELD_OUT + 1]
    states, actions = states[start:end], actions[start:end]
    frames, four, initial = replay(model, states, actions, 4)
    second_frames, eight, other_initial = replay(model, states, actions, 8)
    np.testing.assert_array_equal(initial, other_initial)
    np.testing.assert_array_equal(frames, second_frames)
    assert len(four) == len(eight) == HORIZON and four[:4] == eight[:4]
    data = {"steps": STEPS, "startTip": rounded(initial[:2], 6), "startBlock": rounded(initial[2:], 6),
            "demo": rounded(actions[FRAME:FRAME+HORIZON]),
            "trainingNoise": rounded(noise(112).numpy().reshape(16, 2)*SCALE+initial[:2]),
            "plans": rounded(frames), "runs": {"4": four, "8": eight}}
    reference_steps = 64
    trials = {}
    for steps in (1, 2, 4, 8, 16, reference_steps):
        if steps == STEPS:
            snapshots, rows = frames, eight[:8]
        else:
            snapshots, rows, restored = replay(model, states, actions, 8, steps=steps, moves=8)
            np.testing.assert_array_equal(restored, initial)
        np.testing.assert_array_equal(snapshots[0], frames[0])
        assert len(rows) == 8 and len(snapshots) == steps + 1
        trials[steps] = {"plan": rounded(snapshots[-1]),
                        "fingertip": [point for row in rows for point in row["tip"]]}
    data["trainingDistribution"] = distribution
    data["solverComparison"] = {"referenceSteps": reference_steps, "trials": trials}
    args.output.write_text(json.dumps(data, separators=(",", ":"), allow_nan=False) + "\n")
    print(f"Saved {len(frames)} solver snapshots and {len(four) + len(eight)} controller moves.")


if __name__ == "__main__":
    main()
