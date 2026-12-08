"""
Export the data behind the interactive figures in the "RL for VLAs" guide.

Run from anywhere, after running the course (lessons 1-5), pointing at the course folder:

    python export_guide_data.py /path/to/rl-for-vla-course

It writes, next to this script:
    layouts.json      48 test tasks (the first 48 of the course's 500 evaluation tasks), with
                      every checkpoint's greedy trajectory, so the browser can check itself
    qlearning.json    lesson 1's tabular Q-learning run on layout seed 3, with snapshots
    gae_episode.json  two real episodes from the PPO-fine-tuned TinyVLA, with its value estimates
    weights/*.bin     the four TinyVLA checkpoints as raw little-endian float32
    weights/manifest.json   parameter names, shapes and offsets into each .bin file
    model_tests.json  logits and values for a few observations, to verify the JavaScript model
    *_log.json        copies of the training logs from outputs/
"""

import json
import pathlib
import shutil
import sys

import numpy as np

COURSE = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
sys.path.insert(0, str(COURSE))
OUT = pathlib.Path(__file__).resolve().parent

import torch  # noqa: E402

from common.langgrid import GRID, NUM_ACTIONS, LangGrid  # noqa: E402
from common.tiny_vla import load_checkpoint  # noqa: E402

torch.set_num_threads(2)
CKPTS = ["vla_bc", "vla_ppo_from_bc", "vla_grpo_from_bc", "vla_ppo_from_scratch"]


def dump(obj, name):
    with open(OUT / name, "w") as f:
        json.dump(obj, f, separators=(",", ":"))
    print("wrote", name, (OUT / name).stat().st_size, "bytes")


def layout_of(env, i):
    return {
        "agent": env.agent[i].tolist(),
        "objects": [{"pos": env.obj_pos[i, j].tolist(), "color": int(env.obj_color[i, j]),
                     "shape": int(env.obj_shape[i, j])} for j in range(env.num_objects)],
        "instr": env.instr[i].tolist(),
        "text": env.instr_text[i],
    }


# ------------------------------------------------------------------ 1. Q-learning (same seeds as lesson 1)
def export_qlearning():
    LAYOUT_SEED, EPISODES, ALPHA, GAMMA, EPS_START, EPS_END = 3, 3000, 0.5, 0.9, 1.0, 0.05
    SNAPS = {0, 10, 25, 50, 100, 200, 400, 800, 1500, 3000}
    env = LangGrid(num_envs=1, seed=0)
    env.reset(seed=LAYOUT_SEED)
    layout = layout_of(env, 0)
    Q = np.zeros((GRID * GRID, NUM_ACTIONS))
    visits = np.zeros(GRID * GRID, np.int64)
    rng = np.random.default_rng(0)
    successes, snapshots, worked = [], [], None

    def snapshot(ep):
        snapshots.append({"episode": ep, "q": np.round(Q, 4).tolist(), "visits": visits.tolist(),
                          "epsilon": round(max(EPS_END, EPS_START - (EPS_START - EPS_END) * ep / (0.6 * EPISODES)), 3)})

    snapshot(0)
    for episode in range(EPISODES):
        eps = max(EPS_END, EPS_START - (EPS_START - EPS_END) * episode / (0.6 * EPISODES))
        env.reset(seed=LAYOUT_SEED)
        s = env.agent_cell()[0]
        visits[s] += 1
        while not env.done[0]:
            if rng.random() < eps:
                a = rng.integers(NUM_ACTIONS)
            else:
                a = rng.choice(np.flatnonzero(Q[s] == Q[s].max()))
            _, r, done, _ = env.step(np.array([a]))
            s_next = env.agent_cell()[0]
            visits[s_next] += 1
            target = r[0] if done[0] else r[0] + GAMMA * Q[s_next].max()
            old = Q[s, a]
            Q[s, a] += ALPHA * (target - Q[s, a])
            # remember one non-terminal update with a clearly non-zero target, for the worked example
            if worked is None and episode > 50 and not done[0] and Q[s_next].max() > 0.5 and abs(target - old) > 0.25:
                worked = {"episode": episode + 1, "s": int(s), "a": int(a), "r": float(r[0]),
                          "s_next": int(s_next), "old": float(old), "max_next": float(Q[s_next].max()),
                          "target": float(target), "new": float(Q[s, a]), "alpha": ALPHA, "gamma": GAMMA}
            s = s_next
        successes.append(float(env.success[0]))
        if episode + 1 in SNAPS:
            snapshot(episode + 1)

    def run_greedy(seed, n):
        test = LangGrid(num_envs=n)
        test.reset(seed=seed)
        while not test.done.all():
            test.step(Q[test.agent_cell()].argmax(axis=1))
        return float(test.success.mean())

    curve = [float(np.mean(successes[i:i + 50])) for i in range(0, EPISODES, 50)]
    dump({"layout": layout, "alpha": ALPHA, "gamma": GAMMA, "snapshots": snapshots, "worked": worked,
          "success_per_50": curve, "greedy_own_layout": run_greedy(LAYOUT_SEED, 1),
          "greedy_new_layouts": run_greedy(999, 500)}, "qlearning.json")


# ------------------------------------------------------------------ 2. weights
def export_weights():
    (OUT / "weights").mkdir(exist_ok=True)
    manifest = {}
    for name in CKPTS:
        model, ckpt = load_checkpoint(COURSE / "outputs" / "checkpoints" / f"{name}.pt")
        params, offset, chunks = [], 0, []
        for key, tensor in model.state_dict().items():
            arr = tensor.detach().cpu().numpy().astype("<f4")
            params.append({"name": key, "shape": list(arr.shape), "offset": offset})
            offset += arr.size
            chunks.append(arr.ravel())
        np.concatenate(chunks).tofile(OUT / "weights" / f"{name}.bin")
        manifest[name] = {"config": model.config, "count": offset, "params": params}
        print("wrote", f"weights/{name}.bin", offset * 4, "bytes")
    with open(OUT / "weights" / "manifest.json", "w") as f:
        json.dump(manifest, f, separators=(",", ":"))


# ------------------------------------------------------------------ 3. layouts + greedy trajectories + model tests
@torch.no_grad()
def export_layouts_and_tests():
    n = 48
    env = LangGrid(num_envs=n)
    env.reset(seed=12345)
    layouts = [layout_of(env, i) for i in range(n)]
    for name in CKPTS:
        model, _ = load_checkpoint(COURSE / "outputs" / "checkpoints" / f"{name}.pt")
        model.eval()
        run = LangGrid(num_envs=n)
        obs = run.reset(seed=12345)
        paths = [[run.agent[i].tolist()] for i in range(n)]
        for _ in range(run.max_steps):
            alive = ~run.done
            if not alive.any():
                break
            tokens, _, _ = model.act(obs, greedy=True)
            obs, _, _, _ = run.step(tokens)
            for i in np.flatnonzero(alive):
                paths[i].append(run.agent[i].tolist())
        outcomes = run.outcomes()
        for i in range(n):
            layouts[i].setdefault("greedy", {})[name] = {"path": paths[i], "outcome": str(outcomes[i])}

    # model tests: the first 6 layouts at their start, plus the robot moved to two other cells
    tests = []
    env6 = LangGrid(num_envs=6)
    obs = env6.reset(seed=12345)
    cases = [(i, None) for i in range(6)] + [(0, (0, 0)), (1, (7, 7))]
    for i, move_to in cases:
        if move_to is not None:
            env6.agent[i] = move_to
            obs = env6._obs()
        entry = {"layout": i, "agent": env6.agent[i].tolist(), "outputs": {}}
        for name in CKPTS:
            model, _ = load_checkpoint(COURSE / "outputs" / "checkpoints" / f"{name}.pt")
            logits, value = model(torch.as_tensor(obs["image"][i:i + 1]), torch.as_tensor(obs["instr"][i:i + 1]))
            entry["outputs"][name] = {"logits": np.round(logits[0].numpy(), 6).tolist(),
                                      "value": round(float(value[0]), 6)}
        tests.append(entry)
    dump(layouts, "layouts.json")
    dump(tests, "model_tests.json")


# ------------------------------------------------------------------ 4. two real episodes for the GAE figure
@torch.no_grad()
def export_gae_episodes():
    model, _ = load_checkpoint(COURSE / "outputs" / "checkpoints" / "vla_ppo_from_bc.pt")
    model.eval()
    torch.manual_seed(4)
    found = {}
    env = LangGrid(num_envs=64)
    obs = env.reset(seed=2024)
    start = [layout_of(env, i) for i in range(64)]
    paths = [[env.agent[i].tolist()] for i in range(64)]
    values = [[] for _ in range(64)]
    for _ in range(env.max_steps):
        alive = ~env.done
        if not alive.any():
            break
        tokens, _, value = model.act(obs, greedy=False)
        obs, _, _, _ = env.step(tokens)
        for i in np.flatnonzero(alive):
            values[i].append(round(float(value[i]), 4))
            paths[i].append(env.agent[i].tolist())
    outcomes = env.outcomes()
    for i in range(64):
        T = len(values[i])
        if outcomes[i] == "success" and 5 <= T <= 8 and "success" not in found:
            found["success"] = i
        if outcomes[i] == "wrong_object" and 3 <= T <= 8 and "wrong_object" not in found:
            found["wrong_object"] = i
    episodes = []
    for kind, i in found.items():
        T = len(values[i])
        rewards = [0.0] * T
        if kind == "success":
            rewards[-1] = 1.0
        episodes.append({"kind": kind, "layout": start[i], "path": paths[i], "values": values[i], "rewards": rewards})
    dump({"gamma": 0.95, "episodes": episodes}, "gae_episode.json")


# ------------------------------------------------------------------ 5. logs
def copy_logs():
    logs = {
        "02_policy_gradients/reinforce_log.json": "reinforce_log.json",
        "03_ppo/ppo_log.json": "ppo_log.json",
        "04_vla_from_scratch/bc_log.json": "bc_log.json",
        "05_rl_finetune_vla/ppo_from_bc.json": "ppo_from_bc_log.json",
        "05_rl_finetune_vla/grpo_from_bc.json": "grpo_from_bc_log.json",
        "05_rl_finetune_vla/ppo_from_scratch.json": "ppo_from_scratch_log.json",
    }
    for src, dst in logs.items():
        shutil.copy(COURSE / "outputs" / src, OUT / dst)
        print("copied", dst)


if __name__ == "__main__":
    export_qlearning()
    export_weights()
    export_layouts_and_tests()
    export_gae_episodes()
    copy_logs()
