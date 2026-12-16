(() => {
  "use strict";
  const add = globalThis.FieldExercises.add;

  add({
    id: "rl-index",
    title: "Find a first successful attempt",
    intro: "The overview explains why an imitation checkpoint helps a robot discover sparse rewards. Explore how reliable individual moves, task length, and a rollout budget change the chance of seeing a success.",
    controls: [["Chance of a good move", 0.1, 1, 0.05, ""], ["Moves required", 1, 12, 1, "moves"], ["Independent attempts", 1, 100, 1, "attempts"]],
    metrics: [["Success per attempt", "%", 2], ["Chance of at least one success", "%", 2], ["Expected successful attempts", "", 2]],
    compute: ([p, moves, attempts]) => {
      const success = p ** moves;
      return [100 * success, 100 * (1 - (1 - success) ** attempts), attempts * success];
    },
    model: "One attempt succeeds only if every move is good. With independent moves its success probability is q = p raised to the number of moves. Across N independent attempts, the chance of any success is 1 − (1 − q) raised to N, while the expected number is Nq. Real robot errors are correlated, tasks may allow recovery, and imitation changes more than a single probability. These are assumed probabilities, not measured TinyVLA results.",
    levels: [
      {
        task: "Keep the five-move task and 20-attempt budget. Raise the chance of seeing at least one success to 75% or more.",
        start: [0.3, 5, 20], active: [0], goals: [[1, 75, null]],
        hint: "A small improvement in each move is multiplied across the full sequence. Watch both the per-attempt probability and the batch probability.",
        question: "Why can imitation help before the first RL update?",
        choices: ["It can make rewarded attempts common enough to learn from.", "It makes the reward unnecessary.", "It guarantees that every unseen task succeeds."], answer: 0,
        why: "A useful starting policy reaches success more often, so reward-based updates have evidence to use. Imitation neither removes the reward nor guarantees generalization."
      },
      {
        task: "Explore task length as well as move quality. With 20 attempts, obtain 10–15% success per attempt and at least a 90% chance of discovering a success.",
        start: [0.5, 8, 20], active: [0, 1], goals: [[0, 10, 15], [1, 90, null]],
        hint: "You can change the number of factors in p raised to the task length. A modest per-attempt chance can still accumulate into a high batch chance.",
        question: "If the per-attempt probability stays fixed, what does increasing the rollout count do?",
        choices: ["It makes every individual attempt more skilled.", "It creates more opportunities to observe a success.", "It changes the instruction understood by the policy."], answer: 1,
        why: "More independent attempts increase the chance of observing success. This calculation does not update the policy or improve an individual attempt."
      },
      {
        task: "Work with a rare-success task. Keep success per attempt at or below 2%, reach at least an 80% chance of seeing a success, and keep expected successes at or below 1.8.",
        start: [0.4, 8, 20], active: [0, 1, 2], goals: [[0, null, 2], [1, 80, null], [2, null, 1.8]],
        hint: "An expected count near 1.7 can give a high chance of at least one success, but only if the rollout budget is large enough for this rare event.",
        question: "Does an expected count of 1.7 mean this batch must contain a successful attempt?",
        choices: ["Yes, expectations are a minimum count.", "Yes, the fractional part is rounded up.", "No, some batches can still have no successes."], answer: 2,
        why: "An expectation is an average over repeated batches. Even an 80% discovery probability leaves about one batch in five without a successful attempt under these assumptions."
      }
    ]
  });

  add({
    id: "rl-rl-basics",
    title: "Update one Q-table entry",
    intro: "Reproduce the worked Q-learning update from the lesson. The old value is 0.450 and the immediate reward is zero, but the next state can still make the action valuable.",
    controls: [["Learning rate α", 0, 1, 0.05, ""], ["Discount γ", 0, 1, 0.05, ""], ["Best next-state Q", 0, 1, 0.001, ""]],
    metrics: [["Updated Q", "", 3], ["Bellman target", "", 3], ["Target minus old Q", "", 3]],
    compute: ([alpha, gamma, next]) => {
      const target = gamma * next;
      return [0.45 + alpha * (target - 0.45), target, target - 0.45];
    },
    model: "For this nonterminal transition, r = 0 and old Q = 0.450. The target is γ × max Q at the next state, and new Q = old Q + α × (target − old Q). The lesson uses next Q = 0.833, γ = 0.9, and α = 0.5. At a terminal state the target would be the immediate reward alone, without a future-value term. This is one update, not a complete training run.",
    levels: [
      {
        task: "Keep the lesson’s next-state value and discount. Choose a learning rate that makes the updated Q approximately 0.600, within 0.001.",
        start: [0.1, 0.9, 0.833], active: [0], goals: [[0, 0.599, 0.601]],
        hint: "The target is about 0.750. The requested update lies halfway between the old value and that target.",
        question: "Why does Q increase even though the immediate reward is zero?",
        choices: ["Q-learning invents a positive immediate reward.", "The discounted value of the next state raises the target.", "Every Q update must increase the value."], answer: 1,
        why: "The target includes expected future value. A zero reward on this move does not mean the move cannot help reach a later reward."
      },
      {
        task: "Lower the discount so the Bellman target is 0.499–0.501. Then choose a learning rate that puts the updated Q between 0.470 and 0.480.",
        start: [0.5, 0.9, 0.833], active: [0, 1], goals: [[1, 0.499, 0.501], [0, 0.47, 0.48]],
        hint: "First move the target with γ. Then use α to choose how far the old value moves toward it.",
        question: "Which quantity changes the Bellman target in this experiment?",
        choices: ["The discount γ.", "The learning rate α.", "The number of decimal places in the display."], answer: 0,
        why: "Here γ scales the next-state value. α determines the step toward the target and does not change the target itself."
      },
      {
        task: "Model disappointing future evidence. Set a target of 0.248–0.252 and update Q to 0.298–0.302, with a target-minus-old-Q difference of at most −0.190.",
        start: [0.2, 0.9, 0.833], active: [0, 1, 2], goals: [[1, 0.248, 0.252], [0, 0.298, 0.302], [2, null, -0.19]],
        hint: "A target near 0.25 lies 0.20 below the old value. The requested Q moves most, but not all, of the way toward it.",
        question: "Why should this update decrease Q?",
        choices: ["A zero reward always forces Q to zero immediately.", "Discounts below one forbid positive action values.", "The new target is lower than the previous estimate."], answer: 2,
        why: "Q-learning corrects an overestimate when its target is lower. With α below one, it makes a partial correction rather than replacing the old value immediately."
      }
    ]
  });

  add({
    id: "rl-policy-gradients",
    title: "Remove noise with a baseline",
    intro: "Reduce the lesson’s policy-gradient idea to two possible actions. Compare the expected gradient with the variability of individual sampled updates.",
    controls: [["Probability of the rewarding action", 0.1, 0.9, 0.1, ""], ["Action-independent baseline", 0, 2, 0.1, ""], ["Reward added to both actions", 0, 1, 0.1, ""]],
    metrics: [["Expected logit gradient", "", 3], ["Gradient variance", "", 4], ["Other action’s advantage", "", 2]],
    compute: ([p, baseline, shift]) => {
      const good = (1 + shift - baseline) * (1 - p);
      const other = (shift - baseline) * -p;
      const mean = p * (1 - p);
      const variance = p * (good - mean) ** 2 + (1 - p) * (other - mean) ** 2;
      return [mean, variance, shift - baseline];
    },
    model: "A two-action bandit gives rewards 1 + shift and shift. p is the rewarding action’s probability. For its logit θ, sampled REINFORCE gradients are (1 + shift − baseline)(1 − p) after that action, or (shift − baseline)(−p) after the other. Their expected value is p(1 − p). The displayed variance is the exact variance of those two samples. The baseline is held independent of the sampled action. This analytic toy does not model LangGrid trajectories or neural-network training.",
    levels: [
      {
        task: "Adjust the policy probability until the expected logit gradient reaches its maximum of 0.250.",
        start: [0.8, 0, 0], active: [0], goals: [[0, 0.25, 0.25]],
        hint: "The expression p(1 − p) is small when either action is almost certain. Compare probabilities on both sides of one half.",
        question: "Why is the gradient small when the rewarding action is already almost certain?",
        choices: ["There is less probability mass left to move toward that action.", "The rewarding action stops giving reward.", "The baseline deletes successful samples."], answer: 0,
        why: "For a sigmoid probability, the logit’s expected gradient contains p(1 − p). Saturation makes a further probability change small, even though the reward remains positive."
      },
      {
        task: "Choose a policy and baseline that make the other action’s advantage −0.50 and bring gradient variance down to 0.0001 or less.",
        start: [0.5, 0, 0], active: [0, 1], goals: [[2, -0.5, -0.5], [1, 0, 0.0001]],
        hint: "With equally likely actions, a baseline halfway between their rewards makes the two possible logit-gradient samples agree.",
        question: "What does the baseline change in this calculation?",
        choices: ["The expected policy-gradient direction.", "The rewards emitted by the environment.", "The variability of sampled gradients."], answer: 2,
        why: "An action-independent baseline cancels in the expected score-function gradient, but it changes how noisy individual estimates are. It does not rewrite the environment’s rewards."
      },
      {
        task: "Explore a shifted reward scale and compensate with the baseline. Find an expected gradient of 0.160, an other-action advantage of −0.80, and variance at or below 0.0001.",
        start: [0.5, 0.5, 1], active: [0, 1, 2], goals: [[0, 0.16, 0.16], [2, -0.8, -0.8], [1, 0, 0.0001]],
        hint: "Try a policy that chooses the rewarding action only one fifth of the time. Raising both rewards and the baseline by the same amount leaves both advantages unchanged.",
        question: "Must the baseline that minimizes gradient variance equal the mean reward?",
        choices: ["Yes, for every policy and every parameterization.", "No, the score-function gradient magnitudes also matter.", "No, the best baseline must depend on the sampled action."], answer: 1,
        why: "The variance-minimizing baseline weights outcomes by their score-gradient magnitudes. In this toy it is shift + 1 − p, which differs from the mean reward shift + p unless p is one half."
      }
    ]
  });

  add({
    id: "rl-ppo",
    title: "Find where PPO stops the incentive",
    intro: "Work through the clipped objective for one sampled action. Change its probability ratio, advantage, and clip range to inspect both useful and harmful directions of an update.",
    controls: [["New / old probability ratio", 0, 2, 0.05, "×"], ["Advantage", -2, 2, 0.5, ""], ["Clip range ε", 0.05, 0.4, 0.05, ""]],
    metrics: [["Clipped objective", "", 2], ["Unclipped objective", "", 2], ["Ratio above the upper clip edge", "×", 2]],
    compute: ([ratio, advantage, epsilon]) => [Math.min(ratio * advantage, Math.max(1 - epsilon, Math.min(1 + epsilon, ratio)) * advantage), ratio * advantage, ratio - (1 + epsilon)],
    model: "The objective to maximize is min(ratio × A, clip(ratio, 1 − ε, 1 + ε) × A). The lesson’s usual ε is 0.2. Clipping removes the incentive for further helpful movement beyond one edge, depending on the sign of A. It is not a hard constraint on the actual ratio and does not freeze every out-of-range update. This is one sample’s surrogate objective, not a complete PPO loss or a guarantee of policy improvement.",
    levels: [
      {
        task: "For advantage +1 and ε = 0.2, reach a clipped objective of 1.20 while the unclipped objective is at least 1.30.",
        start: [1, 1, 0.2], active: [0], goals: [[0, 1.2, 1.2], [1, 1.3, null]],
        hint: "Raise the ratio past the upper clip edge. Watch which output keeps growing and which becomes flat.",
        question: "Why does the clipped objective flatten here?",
        choices: ["PPO deletes all samples with positive advantage.", "Further increasing this already-likely good action no longer improves this sample’s objective.", "The action’s real probability is forcibly set to 1.2."], answer: 1,
        why: "For positive advantage, the upper clip edge caps the helpful contribution of this sample. The ratio is a relative probability, and the objective does not directly overwrite the policy."
      },
      {
        task: "Change the sign of the advantage. Find a clipped objective of −0.80 and an unclipped objective of −0.60.",
        start: [1, 1, 0.2], active: [0, 1], goals: [[0, -0.8, -0.8], [1, -0.6, -0.6]],
        hint: "For a negative advantage, reducing the action’s probability is the helpful direction. The lower clip edge is the relevant one.",
        question: "Which direction is clipped for an action with negative advantage?",
        choices: ["Reducing its ratio below 1 − ε.", "Increasing its ratio above 1 + ε in every case.", "Both directions become flat as soon as the ratio is not one."], answer: 0,
        why: "PPO stops rewarding further reductions once an unfavorable action is already sufficiently less likely for this batch. The minimum in the formula makes the two signs asymmetric."
      },
      {
        task: "Find a ratio at least 0.20 above the upper clip edge while both objectives equal −1.40. Show an out-of-range update that has not become flat.",
        start: [1.5, 1, 0.2], active: [0, 1, 2], goals: [[2, 0.2, null], [0, -1.4, -1.4], [1, -1.4, -1.4]],
        hint: "Making an unfavorable action more likely moves in the harmful direction. Inspect the minimum with a negative advantage and a ratio above one.",
        question: "What does this example show about PPO clipping?",
        choices: ["It guarantees that every ratio stays inside the interval.", "It prevents the objective from becoming negative.", "It clips an incentive in a helpful direction, rather than every ratio outside the interval."], answer: 2,
        why: "For a negative advantage and an excessively high ratio, the unclipped term is more pessimistic and remains active. Clipping is a surrogate-objective mechanism, not a hard probability bound."
      }
    ]
  });

  add({
    id: "rl-tiny-vla",
    title: "Decode an action token",
    intro: "Use the lesson’s vertical-motion tokenizer range, about −11.69 to +11.74 mm. Compare bin precision with what happens when a desired command falls outside the encoded range.",
    controls: [["Desired vertical movement", -15, 15, 0.01, "mm"], ["Number of bins", 2, 256, 2, "bins"], ["Scale of the encoded range", 0.5, 1.5, 0.1, "×"]],
    metrics: [["Token index", "", 0], ["Executed bin center", "mm", 3], ["Absolute command error", "mm", 3]],
    compute: ([command, bins, scale]) => {
      const low = -11.6888722744822 * scale;
      const high = 11.735907641693289 * scale;
      const width = (high - low) / bins;
      const clipped = Math.max(low, Math.min(high, command));
      const token = Math.min(bins - 1, Math.max(0, Math.floor((clipped - low) / width)));
      const decoded = low + (token + 0.5) * width;
      return [token, decoded, Math.abs(command - decoded)];
    },
    model: "At range scale 1, the bounds are the same 1st and 99th percentiles used in the lesson’s vla.js tokenizer. Divide the range into equal bins, clip the desired command to the range, and execute the selected bin’s center. Increasing bin count reduces the worst-case rounding error for in-range commands, but not arbitrary clipping error. Changing range scale is a hypothetical tokenizer redesign, not a change to the trained TinyVLA model.",
    levels: [
      {
        task: "With 16 bins and the original range, choose a command that selects token 10 with at most 0.010 mm of error.",
        start: [3.2, 16, 1], active: [0], goals: [[0, 10, 10], [2, null, 0.01]],
        hint: "Once token 10 is selected, the executed value stays at its bin center. Move the desired value close to that center.",
        question: "Why do several desired values execute as the same movement?",
        choices: ["All vertical movements are ignored.", "The tokenizer predicts a continuous value without rounding.", "Values in the same bin share one token and one decoded center."], answer: 2,
        why: "Discretization maps a range of continuous commands to the same token. The decoder executes the bin center, which introduces rounding error unless the desired value is close to it."
      },
      {
        task: "Use at least token index 100. Make the executed movement fall between 3.15 and 3.25 mm, with absolute error no greater than 0.050 mm.",
        start: [3.2, 16, 1], active: [0, 1], goals: [[0, 100, null], [1, 3.15, 3.25], [2, null, 0.05]],
        hint: "More bins make each interval narrower. The lesson’s 256-bin setting is a useful reference for a movement near 3.2 mm.",
        question: "What tradeoff comes with using more bins?",
        choices: ["Finer action resolution, but more token classes for the policy to predict.", "Guaranteed perfect movement on a physical robot.", "A larger number of image patches in every VLA."], answer: 0,
        why: "A finer action vocabulary reduces quantization scale while increasing the classification problem. It does not eliminate model error, control error, or physical execution error."
      },
      {
        task: "Expose clipping despite a fine vocabulary. Select a token index of at least 100, keep the executed positive movement at or below 6 mm, and produce 8–12 mm of absolute command error.",
        start: [3.2, 16, 1], active: [0, 1, 2], goals: [[0, 100, null], [1, 0, 6], [2, 8, 12]],
        hint: "Narrow the encoded range, retain many bins, and request a movement beyond its upper boundary. The last bin cannot represent an arbitrarily large movement.",
        question: "Why would adding still more bins fail to remove this large error?",
        choices: ["The token index is the movement in millimeters.", "The desired value lies outside the encoded range.", "Every bin always represents zero movement."], answer: 1,
        why: "More bins refine the interior of the same range. An out-of-range request still clips to an endpoint region, so its missing extent cannot be recovered by resolution alone."
      }
    ]
  });

  add({
    id: "rl-rl-finetune",
    title: "Budget informative GRPO groups",
    intro: "The lesson uses eight attempts per task and collects useful groups by dynamic sampling. Estimate how often a group contains both success and failure, and what that costs in rollouts.",
    controls: [["Success probability per attempt", 0.05, 0.95, 0.05, ""], ["Attempts per group", 2, 32, 2, "attempts"], ["Useful groups requested", 1, 32, 1, "groups"]],
    metrics: [["Chance a group is informative", "%", 2], ["Expected total attempts", "attempts", 1], ["Useful groups requested", "groups", 0]],
    compute: ([p, size, wanted]) => {
      const useful = 1 - p ** size - (1 - p) ** size;
      return [100 * useful, wanted * size / useful, wanted];
    },
    model: "For independent binary-reward attempts with success probability p, a group of G is informative with probability u = 1 − p^G − (1 − p)^G. Dynamic sampling until K useful groups costs K × G / u attempts in expectation. An all-success or all-failure group has no within-group reward contrast. This model assumes identical independent attempts and tasks, and excludes training time, correlations, and other sources of gradient information.",
    levels: [
      {
        task: "Keep the lesson’s group size of eight. Find an attempt success probability that makes at least 99% of groups informative.",
        start: [0.95, 8, 16], active: [0], goals: [[0, 99, null]],
        hint: "Very easy and very difficult tasks often give identical rewards across all eight attempts. Compare them with a task near the middle.",
        question: "Why does an all-success group provide no relative reward signal here?",
        choices: ["Its rewards are all below zero.", "Every reward equals the group mean, so the centered advantages vanish.", "GRPO never uses successful attempts."], answer: 1,
        why: "The within-group comparison needs reward differences. Identical binary rewards make every centered reward zero, even when all attempts were successful."
      },
      {
        task: "Compare group sizes. Obtain an informative-group probability between 80% and 85%, while collecting 16 useful groups costs at most 320 expected attempts.",
        start: [0.95, 8, 16], active: [0, 1], goals: [[0, 80, 85], [1, null, 320]],
        hint: "Larger groups are more likely to contain disagreement, but every discarded group also consumes more rollouts. Watch both quantities.",
        question: "Does a higher useful-group percentage alone prove a more efficient configuration?",
        choices: ["No, the number of attempts spent per group also matters.", "Yes, group size has no rollout cost.", "Yes, a useful group always needs exactly one attempt."], answer: 0,
        why: "Efficiency depends on useful groups obtained per rollout, not only the fraction of groups retained. Larger groups can improve that fraction while increasing total sampling cost."
      },
      {
        task: "Work in a harder sampling regime where only 30–40% of groups are informative. Request at least 16 useful groups while keeping the expected total at or below 200 attempts.",
        start: [0.95, 8, 16], active: [0, 1, 2], goals: [[0, 30, 40], [2, 16, null], [1, null, 200]],
        hint: "Smaller groups can cost fewer attempts even when many groups are discarded. Inspect groups of four on a task that usually succeeds or usually fails.",
        question: "What does an expected budget below 200 attempts guarantee for the next run?",
        choices: ["The run must finish before attempt 200.", "All discarded groups contained useful reward contrast.", "No fixed bound, because the number of discarded groups varies."], answer: 2,
        why: "The expectation averages over repeated sampling runs. A particular run can need more or fewer attempts, especially when useful groups are relatively rare."
      }
    ]
  });

  add({
    id: "rl-real-world",
    title: "Plan an evaluation you can interpret",
    intro: "The course reports success on hundreds of tasks before comparing policies. Explore how test count, observed success, and episode duration affect uncertainty and the evaluation budget.",
    controls: [["Independent evaluation episodes", 20, 1000, 20, "episodes"], ["Observed success rate", 0, 100, 1, "%"], ["Time per episode including reset", 10, 120, 10, "s"]],
    metrics: [["95% Wilson lower bound", "%", 2], ["95% Wilson upper bound", "%", 2], ["Serial evaluation time", "min", 1]],
    compute: ([episodes, observed, seconds]) => {
      const successes = Math.round(episodes * observed / 100);
      const p = successes / episodes;
      const z2 = 1.96 ** 2;
      const denominator = 1 + z2 / episodes;
      const center = (p + z2 / (2 * episodes)) / denominator;
      const half = 1.96 * Math.sqrt(p * (1 - p) / episodes + z2 / (4 * episodes ** 2)) / denominator;
      return [100 * Math.max(0, center - half), 100 * Math.min(1, center + half), episodes * seconds / 60];
    },
    model: "The observed percentage is converted to a whole success count by rounding N × percentage / 100. The displayed interval is the two-sided 95% Wilson score interval for independent Bernoulli outcomes, using z = 1.96. Its long-run coverage interpretation is about the interval procedure, not a 95% posterior probability for this particular interval. Runtime assumes serial episodes including resets. Correlated tasks, policy-seed variation, distribution shifts, and biased evaluation selection are not represented.",
    levels: [
      {
        task: "Keep the observed success rate at 80%. Add episodes until the full 95% interval lies between 70% and 90%.",
        start: [20, 80, 30], active: [0], goals: [[0, 70, null], [1, null, 90]],
        hint: "Keep the observed fraction fixed and increase only the amount of evidence. Both interval edges should move toward the observed rate.",
        question: "Why is an 80% result on 20 trials less precise than on hundreds of trials?",
        choices: ["There are fewer independent observations constraining the success probability.", "The 20-trial policy must be a smaller neural network.", "A percentage automatically rounds to 100% with enough trials."], answer: 0,
        why: "With a fixed observed fraction, more independent trials reduce sampling uncertainty. They do not automatically improve the policy or change the observed percentage."
      },
      {
        task: "Explore a stronger observed result. Find a test count and observed success rate whose entire 95% interval lies between 90% and 98.5%.",
        start: [20, 80, 30], active: [0, 1], goals: [[0, 90, null], [1, null, 98.5]],
        hint: "A high point estimate alone is insufficient. Increase the evidence until the lower edge also clears the target.",
        question: "What does this interval still leave out when comparing two VLA training methods?",
        choices: ["The possibility that any episode failed.", "Variation across training seeds and untested task distributions.", "The number of evaluation episodes used in its formula."], answer: 1,
        why: "This binomial model describes evaluation sampling for one assumed fixed policy and task distribution. A method comparison also needs suitable seeds, matched protocols, and relevant test coverage."
      },
      {
        task: "Plan a more precise evaluation. Keep the full interval between 76% and 84% and fit the serial evaluation into at most 200 minutes.",
        start: [100, 80, 60], active: [0, 1, 2], goals: [[0, 76, null], [1, null, 84], [2, null, 200]],
        hint: "The course often evaluates 500 tasks. Use that as a reference, then inspect how episode duration changes the total runtime.",
        question: "Before shortening real episodes to fit the time budget, what must stay valid?",
        choices: ["Only the appearance of the published success percentage.", "The assumption that faster evaluation always preserves the task.", "The reset, success criteria, and opportunity to complete the same task."], answer: 2,
        why: "A faster harness is useful only if it still measures the intended behavior. Truncating attempts or changing reset conditions can change the success probability and invalidate the comparison."
      }
    ]
  });
})();
