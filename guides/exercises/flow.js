(() => {
  'use strict';
  const add = globalThis.FieldExercises.add;

  add({
    id: 'flow-basics', title: 'Move one planned destination',
    intro: 'Start dot 7 at (80, 50). Choose a flow-time step and an arrow, then read the next draft before the robot moves.',
    controls: [['Flow-time step', 0, 1, 0.125, ''], ['Arrow x', -16, 16, 1, 'units/flow time'], ['Arrow y', -16, 16, 1, 'units/flow time']],
    metrics: [['Next x', 'units', 2], ['Next y', 'units', 2], ['Flow time advanced', '', 3]],
    compute: ([step, x, y]) => [80 + step * x, 50 + step * y, step],
    model: 'One Euler update adds step × arrow to the planned coordinate. Positive y points down the tabletop view. The arrow stays fixed during this one update. Flow time measures the plan calculation and does not specify seconds of physical motion.',
    levels: [
      {task: 'Use the chapter’s arrow (+8, −4) to place the next draft at (82, 49).', start: [0, 8, -4], active: [0], goals: [[0, 82, 82], [1, 49, 49]],
        hint: 'The required x change is 2 units. Compare that with the arrow’s 8 units per full unit of flow time.',
        question: 'What moved during this calculation?', choices: ['The physical fingertip moved to (82, 49).', 'One destination in the draft plan changed.', 'The demonstrated target was overwritten.'], answer: 1,
        why: 'The Euler step edits a proposed command. The fingertip waits while the plan is generated.'},
      {task: 'Keep the y arrow at −4. Choose the step and x arrow so the next draft is (84, 48).', start: [0.25, 4, -4], active: [0, 1], goals: [[0, 84, 84], [1, 48, 48]],
        hint: 'A 2-unit upward change is half of the y arrow’s full-flow-time change. Use that same fraction for x.',
        question: 'Why must both coordinates use the same step?', choices: ['A destination update advances the whole state by one shared flow-time interval.', 'The x and y coordinates must always be equal.', 'The controller sends the x coordinate before the y coordinate.'], answer: 0,
        why: 'An Euler update advances all coordinates of the draft at the same flow time. Different arrow components can still produce different coordinate changes.'},
      {task: 'Reach (84, 47) while advancing no more than 0.25 units of flow time. Adjust both arrow components to fit the shorter step.', start: [0.5, 4, -4], active: [0, 1, 2], goals: [[0, 84, 84], [1, 47, 47], [2, null, 0.25]],
        hint: 'A quarter step applies only a quarter of each arrow component. Work backward from a change of (+4, −3).',
        question: 'Does a shorter step always create a smaller coordinate change?', choices: ['Yes, regardless of the arrow magnitude.', 'Yes, because flow time is measured in tabletop units.', 'Only when the arrow is held fixed. A larger arrow can offset a shorter step.'], answer: 2,
        why: 'The change is the product of step size and velocity. Here you deliberately change both, so the coordinate change can remain large.'}
    ]
  });

  add({
    id: 'flow-learning', title: 'Construct a velocity training target',
    intro: 'Keep the noise coordinate at 20 and mix it with a demonstration. Compare a predicted arrow with the straight-line target using the guide’s scale of 70.',
    controls: [['Training flow time', 0, 1, 0.125, ''], ['Predicted velocity', 0, 80, 2, 'units/flow time'], ['Demonstration coordinate', 20, 100, 10, 'units']],
    metrics: [['Mixed coordinate', 'units', 2], ['Target velocity', 'units/flow time', 2], ['Scaled squared error', '', 5]],
    compute: ([time, prediction, demonstration]) => {
      const target = demonstration - 20;
      return [20 + time * target, target, ((prediction - target) / 70) ** 2];
    },
    model: 'The mixed coordinate is (1 − time) × 20 + time × demonstration. Target velocity is demonstration − 20. The displayed error is ((prediction − target) / 70)² for one coordinate. The actual training loss averages all 32 scaled coordinates over many chunks.',
    levels: [
      {task: 'Find the halfway input of 40 for the 20-to-60 training pair. Leave the model’s +36 prediction fixed.', start: [0, 36, 60], active: [0], goals: [[0, 40, 40], [1, 40, 40]],
        hint: 'At halfway, the noise and demonstrated coordinates contribute equally.',
        question: 'Why is the target arrow +40 even when the mixed coordinate is also 40?', choices: ['The arrow must equal the mixed coordinate for every pair.', 'The arrow is always the demonstration coordinate.', 'The target is the endpoint difference, 60 − 20.'], answer: 2,
        why: 'The two values happen to match here. The mixed input depends on flow time, while this pair’s constant straight-line velocity is its endpoint difference.'},
      {task: 'Move the mixed input to 50 and reduce this coordinate’s squared velocity error to zero.', start: [0.5, 36, 60], active: [0, 1], goals: [[0, 50, 50], [2, 0, 0]],
        hint: 'The target stays +40 as time changes. A coordinate of 50 is three quarters of the way from 20 to 60.',
        question: 'Should the target velocity shrink as this straight-line pair approaches its demonstration?', choices: ['No. The constant target is still demonstration minus noise.', 'Yes. The target must become the remaining distance.', 'Yes. The target becomes the prediction from the previous checkpoint.'], answer: 0,
        why: 'This training path has a constant derivative. Remaining distance and velocity are different quantities.'},
      {task: 'Construct a new pair with target velocity +80, mixed coordinate 60, and zero scaled squared error.', start: [0.5, 36, 60], active: [0, 1, 2], goals: [[1, 80, 80], [0, 60, 60], [2, 0, 0]],
        hint: 'First choose the demonstration that is 80 units beyond the fixed noise. Then choose time and prediction independently.',
        question: 'Would a zero error on this one coordinate establish that the policy pushes successfully?', choices: ['Yes. A velocity error is the same score as block overlap.', 'No. Other coordinates, other scenes and the executed task still need evaluation.', 'Yes. One matched arrow determines all 16 commands.'], answer: 1,
        why: 'The training target measures a local prediction error. Task success depends on the full generated chunk and its interaction with the simulator.'}
    ]
  });

  // The five checkpoints in flow/trace.json, ordered by training updates.
  const updates = [0, 100, 500, 1500, 4000];
  const heldOut = [2.67147207, .73703253, .60733598, .49211639, .38479707];
  add({
    id: 'flow-training-progress', title: 'Pick a checkpoint under a time limit',
    intro: 'Choose a checkpoint from the replay, numbered 0 through 4. The held-out errors are measured. The time per training update is hypothetical.',
    controls: [['Checkpoint index', 0, 4, 1, ''], ['Time per update', 1, 20, 1, 'ms'], ['Training runs', 1, 8, 1, '']],
    metrics: [['Held-out error', '', 4], ['Total updates', '', 0], ['Serial training time', 's', 2]],
    compute: ([i, ms, runs]) => [heldOut[i], updates[i]*runs, updates[i]*ms*runs/1000],
    model: 'The checkpoints represent 0, 100, 500, 1,500 and 4,000 updates. Each uses 192 chunks per update. The error comes from one held-out episode at four flow times. Serial time excludes evaluation and loading. Changing assumed cost or run count leaves the recorded errors unchanged.',
    levels: [
      { task: 'Find the first checkpoint below 0.75 error, using at most 100 updates.',
        start: [0, 10, 1], active: [0], goals: [[0, null, .75], [1, null, 100]],
        hint: 'Move one checkpoint past the untrained network.',
        question: 'How many practice chunks were processed in these 100 updates?',
        choices: ['100', '19,200', '192'], answer: 1,
        why: 'The run processed 100 batches of 192 chunks. A chunk can appear more than once.' },
      { task: 'Reach at most 0.50 error with one run of at most 9 seconds.',
        start: [2, 12, 1], active: [0, 1], goals: [[0, null, .5], [2, null, 9]],
        hint: 'Find the earliest qualifying checkpoint, then divide 9,000 ms by its update count.',
        question: 'Why compare the saved models on the same held-out examples?',
        choices: ['It makes training faster.', 'It guarantees better pushes.', 'It keeps the evaluation inputs fixed.'], answer: 2,
        why: 'Holding the examples and flow times fixed reduces the chance that an easier evaluation sample explains the change.' },
      { task: 'Budget three or more full runs at the checkpoint below 0.40 error. Spend exactly 48 seconds in total.',
        start: [1, 10, 1], active: [0, 1, 2], goals: [[0, null, .4], [2, 48, 48], [1, 12000, null]],
        hint: 'Use three runs and spread the 48,000 ms evenly across their updates.',
        question: 'Can the replay tell you the spread of errors over three independent runs?',
        choices: ['No, only one recorded training history is shown.', 'Yes, triple the checkpoint error.', 'Yes, divide the error by three.'], answer: 0,
        why: 'The slider budgets additional runs. Measuring variation requires results from independent runs.' }
    ]
  });

  add({
    id: 'flow-flow-lab', title: 'Recompute the arrow after each update',
    intro: 'Explore one coordinate with a hand-written field pointing toward 60. Its arrow changes as the draft changes, just as the planning loop must ask the model again.',
    controls: [['Euler updates', 1, 16, 1, 'updates'], ['Field gain', 0.25, 2, 0.25, ''], ['Starting coordinate', 0, 40, 5, 'units']],
    metrics: [['Finished coordinate', 'units', 3], ['Arrow at the finish', 'units/flow time', 3], ['Gap to exact solution', 'units', 3]],
    compute: ([count, gain, start]) => {
      const updates = Math.round(count);
      let x = start;
      for (let i = 0; i < updates; i++) x += gain * (60 - x) / updates;
      const exact = 60 + (start - 60) * Math.exp(-gain);
      return [x, gain * (60 - x), Math.abs(x - exact)];
    },
    model: 'This illustrative scalar field is velocity = gain × (60 − x). Euler uses a step of 1 / updates and recomputes the arrow from the new x each time. The exact result at flow time 1 is 60 + (start − 60) × exp(−gain). These are teaching calculations, separate from the guide’s recorded neural-network outputs.',
    levels: [
      {task: 'Starting at 20 with gain 1, finish at 50 and leave a final arrow of +10 by choosing the number of updates.', start: [1, 1, 20], active: [0], goals: [[0, 50, 50], [1, 10, 10]],
        hint: 'With two half-steps, first move halfway toward 60, then recompute the remaining difference before moving again.',
        question: 'Why is the second arrow smaller than the first?', choices: ['The updated coordinate is closer to 60, so the field returns a different velocity.', 'The robot moved while the model was planning.', 'The demonstration changed halfway through the calculation.'], answer: 0,
        why: 'The velocity field is evaluated at the current draft. Reusing the first arrow would perform a different calculation.'},
      {task: 'Starting at 20, choose gain and updates to finish between 55 and 57 with a final arrow between +6 and +10.', start: [2, 1, 20], active: [0, 1], goals: [[0, 55, 57], [1, 6, 10]],
        hint: 'A larger gain moves this field closer to its fixed point over one unit of flow time. More updates let you follow its changing arrows.',
        question: 'What does a nonzero final arrow mean here?', choices: ['The Euler loop forgot to reach flow time 1.', 'It means the physical fingertip is still moving.', 'Flow time can reach 1 before this particular field reaches its fixed point.'], answer: 2,
        why: 'The integration interval ends at time 1. A field pointing toward a fixed point can still have nonzero velocity at that time.'},
      {task: 'Choose a new start, gain and update count. Finish between 53 and 54, leave an arrow between +6 and +7, and stay within 0.5 units of the exact solution.', start: [1, 2, 20], active: [0, 1, 2], goals: [[0, 53, 54], [1, 6, 7], [2, null, 0.5]],
        hint: 'Try starting closer to 60 with gain 1. Compare a handful of smaller steps with the one-step overshoot.',
        question: 'What does agreement with the exact solution establish?', choices: ['The resulting command will solve Push-T.', 'The numerical solver closely follows this chosen field for this input.', 'The learned velocity field has zero training error.'], answer: 1,
        why: 'Numerical accuracy concerns integration of the supplied field. The quality of a learned field and the final robot task require separate evidence.'}
    ]
  });

  add({
    id: 'flow-solver-steps', title: 'Budget the recorded solver settings',
    intro: 'Choose among the five recorded solver settings. Compare their measured command gaps with a planning-time budget based on an assumed cost per model call.',
    controls: [['Update doublings from one', 0, 4, 1, 'doublings'], ['Assumed time per model call', 1, 10, 1, 'ms'], ['Plans to generate', 1, 24, 1, 'plans']],
    metrics: [['Recorded mean command gap', 'units', 2], ['Total model calls', 'calls', 0], ['Assumed planning time', 'ms', 0]],
    compute: ([doublings, callTime, plans]) => {
      const setting = Math.round(doublings);
      const calls = 2 ** setting * plans;
      return [[25.49, 13.59, 5.95, 2.57, 1.08][setting], calls, calls * callTime];
    },
    model: 'Doublings 0, 1, 2, 3 and 4 select 1, 2, 4, 8 and 16 Euler updates. Gaps are the chapter’s measured mean command distances from a 64-update reference on one pose. Total calls = updates × plans. Time = calls × assumed milliseconds per call, excluding every other cost. Planning time was not measured in these data.',
    levels: [
      {task: 'Generate one plan with a mean command gap at most 2.6 units using exactly eight model calls.', start: [0, 1, 1], active: [0], goals: [[0, null, 2.6], [1, 8, 8]],
        hint: 'Each increment of the first control doubles the number of updates from one.',
        question: 'What is the reference used by the recorded gap?', choices: ['A perfect human command sequence.', 'The same model integrated with 64 updates.', 'The final target outline of the block.'], answer: 1,
        why: 'The reference is a finer numerical solution for the same model and starting conditions. It does not certify an expert trajectory or successful push.'},
      {task: 'Use 16 model calls for one plan, reduce the recorded gap to at most 1.1 units, and model a total planning time of 64 ms.', start: [3, 10, 1], active: [0, 1], goals: [[0, null, 1.1], [1, 16, 16], [2, 64, 64]],
        hint: 'Select the smallest recorded gap first. Divide the 64 ms budget by its number of calls to find the assumed per-call time.',
        question: 'Can this calculation establish that the real model takes 64 ms?', choices: ['No. The per-call time is an assumption that needs measurement.', 'Yes. The command gap determines elapsed time.', 'Yes. Euler always costs four milliseconds per step.'], answer: 0,
        why: 'The gap is measured, while the timing input is hypothetical. Actual latency also includes implementation and hardware effects.'},
      {task: 'Plan a workload requiring 384 model calls. Keep the recorded command gap at most 1.1 units and the assumed total planning time at most 800 ms.', start: [3, 10, 12], active: [0, 1, 2], goals: [[1, 384, 384], [0, null, 1.1], [2, null, 800]],
        hint: 'The 16-update setting needs 24 plans to reach 384 calls. The remaining decision is how much time each call may take.',
        question: 'What tradeoff appears when the solver takes more updates?', choices: ['Every extra update guarantees higher block overlap.', 'The physical controller must send more commands per plan.', 'Numerical agreement can improve while the model-call budget grows.'], answer: 2,
        why: 'These recorded settings approach the finer solver with more calls. Task success and the executed command prefix are separate quantities.'}
    ]
  });

  add({
    id: 'flow-flow-execution', title: 'Separate solver steps from robot moves',
    intro: 'Count plans, model calls and observation age for a short execution. Each finished robot move lasts 0.1 seconds and each plan contains 16 commands.',
    controls: [['Completed robot moves', 0, 16, 1, 'moves'], ['Commands sent per plan', 4, 8, 4, 'moves'], ['Euler updates per plan', 1, 16, 1, 'updates']],
    metrics: [['Plans requested', 'plans', 0], ['Model calls used', 'calls', 0], ['Age of current plan observation', 's', 1]],
    compute: ([moves, horizon, updates]) => {
      const plans = Math.ceil(moves / horizon);
      const age = moves === 0 ? 0 : ((moves - 1) % horizon + 1) * 0.1;
      return [plans, plans * updates, age];
    },
    model: 'A plan is requested before each group of four or eight moves. Plans = ceil(completed moves / horizon) and calls = plans × Euler updates. Observation age is read immediately after the selected move and before any next replan. This budget omits planning latency, robot tracking error and contact dynamics.',
    levels: [
      {task: 'With four moves per plan, find the first move that uses plan 2. Its observation should be only 0.1 seconds old.', start: [0, 4, 8], active: [0], goals: [[0, 2, 2], [2, 0.1, 0.1]],
        hint: 'Moves 1–4 use the first plan. The next move uses the first command from a fresh plan.',
        question: 'Why do the chapter’s two command streams first differ at move 5?', choices: ['One robot has replanned after four moves while the other still uses its original plan.', 'The fifth Euler update moves the physical robot.', 'Both robots always generate different first plans.'], answer: 0,
        why: 'Both begin with the same plan. The four-move controller obtains a fresh observation before move 5, while the eight-move controller continues its original chunk.'},
      {task: 'Reach the end of move 5 with only one plan requested and an observation age of 0.5 seconds.', start: [5, 4, 8], active: [0, 1], goals: [[0, 1, 1], [2, 0.5, 0.5]],
        hint: 'A single plan can cover five moves only if the execution horizon is longer than four.',
        question: 'What is the cost of using the older plan longer?', choices: ['The solver necessarily produces fewer than 16 destinations.', 'The network is trained again after every move.', 'The next command can use an older observation of the table.'], answer: 2,
        why: 'Executing a longer prefix delays the next observation and replan. It does not change the stored model weights or the original chunk length.'},
      {task: 'Finish 16 moves using four plans and 32 model calls. Keep the final observation age at 0.4 seconds.', start: [16, 8, 16], active: [0, 1, 2], goals: [[0, 4, 4], [1, 32, 32], [2, 0.4, 0.4]],
        hint: 'Four plans across 16 moves means four commands per plan. Split the 32 calls evenly across those plans.',
        question: 'Can two schedules use the same total model calls while observing at different intervals?', choices: ['No. One model call is exactly one robot move.', 'Yes. Solver updates per plan and executed moves per plan are separate choices.', 'No. A 16-command chunk must be executed completely.'], answer: 1,
        why: 'Four plans with eight updates each and two plans with 16 updates each both use 32 calls. Their observation schedules still differ.'}
    ]
  });

  add({
    id: 'flow-comparison', title: 'Compare noise and velocity targets',
    intro: 'Use one clean coordinate and one noise draw to construct two different training targets. Change the diffusion signal fraction to see which quantities depend on the corruption level.',
    controls: [['Noise draw', -2, 2, 0.5, ''], ['Clean coordinate', -2, 2, 0.5, ''], ['Diffusion signal fraction', 0.25, 1, 0.25, '']],
    metrics: [['Diffusion noise target', '', 2], ['Straight-flow velocity target', '', 2], ['Diffusion noisy coordinate', '', 3]],
    compute: ([noise, clean, alpha]) => [noise, clean - noise, Math.sqrt(alpha) * clean + Math.sqrt(1 - alpha) * noise],
    model: 'The diffusion example predicts the sampled noise ε for x = sqrt(alpha) × clean + sqrt(1 − alpha) × ε. The straight-line flow target is clean − ε. This scalar comparison isolates the target definitions. The corresponding input paths and sampling updates are different, and full policies condition on observations and all chunk coordinates.',
    levels: [
      {task: 'Keep the noise target at +1 while making the flow velocity target −2.', start: [1, 1, 0.5], active: [1], goals: [[1, -2, -2], [0, 1, 1]],
        hint: 'Subtract the fixed noise draw from the clean coordinate to form the flow target.',
        question: 'Can these two training targets point in opposite directions for the same pair?', choices: ['No. Both must be the clean coordinate.', 'Yes. One is the noise draw and the other is clean minus noise.', 'No. Their signs are fixed by the camera image.'], answer: 1,
        why: 'The targets encode different quantities. With clean −1 and noise +1, the noise target is +1 and the straight-flow target is −2.'},
      {task: 'Make the diffusion noise target −1, the flow target +2 and the diffusion noisy coordinate zero at the fixed signal fraction of 0.5.', start: [1, 1, 0.5], active: [0, 1], goals: [[0, -1, -1], [1, 2, 2], [2, 0, 0]],
        hint: 'At a signal fraction of 0.5, the clean and noise terms have equal square-root weights. Opposite values cancel.',
        question: 'Does a noisy input of zero imply that both training targets are zero?', choices: ['Yes. Training targets are copies of the noisy input.', 'Yes. Opposite endpoints remove the entire training example.', 'No. The endpoint pair still determines nonzero targets.'], answer: 2,
        why: 'Cancellation in an input does not erase the sampled noise or the endpoint difference. Across many examples, conditioning information helps the model infer useful predictions.'},
      {task: 'Keep targets +1 for diffusion and −2 for flow. Choose a signal fraction giving a diffusion noisy coordinate between −0.37 and −0.36.', start: [1, 1, 0.5], active: [2, 0, 1], goals: [[2, -0.37, -0.36], [0, 1, 1], [1, -2, -2]],
        hint: 'The target constraints fix clean at −1 and noise at +1. Increase the clean contribution in the square-root mixture.',
        question: 'What changes when only the signal fraction changes for this fixed pair?', choices: ['The diffusion input changes while these two target definitions stay fixed.', 'The stored Gaussian noise draw changes sign.', 'The straight-line flow target becomes an Euler step size.'], answer: 0,
        why: 'The noise level changes how the diffusion input is constructed. The sampled noise and the straight-line endpoint difference remain the same for this pair.'}
    ]
  });

  add({
    id: 'flow-notebook', title: 'Separate average gains from individual failures',
    intro: 'Reconstruct the notebook’s 100-update versus 4,000-update comparison. Keep training error, mean task outcome and one difficult pose as separate measurements.',
    controls: [['Later held-out velocity error', 0.001, 1, 0.001, 'MSE'], ['Later mean final overlap', 0, 10, 0.1, '%'], ['Later overlap on pose 200007', 0, 10, 0.1, '%']],
    metrics: [['Relative velocity-error reduction', '%', 2], ['Mean overlap gain', 'percentage points', 1], ['Pose 200007 overlap gain', 'percentage points', 1]],
    compute: ([loss, mean, pose]) => [100 * (0.737 - loss) / 0.737, mean - 2.2, pose - 6.3],
    model: 'The fixed earlier results are held-out error 0.737, mean overlap 2.2%, and pose-200007 overlap 6.3%. The chapter reports later values 0.385, 3.9% and 0%. Controls re-score these summaries and hypothetical alternatives without training or simulating a policy. Relative error reduction uses the earlier error as denominator. Overlap differences use percentage points.',
    levels: [
      {task: 'Match the reported later velocity error by obtaining a relative error reduction between 47.7% and 47.8%.', start: [0.737, 2.2, 6.3], active: [0], goals: [[0, 47.7, 47.8]],
        hint: 'Compare the reported later error of 0.385 with the fixed earlier error of 0.737.',
        question: 'What did this held-out error measure?', choices: ['Squared velocity-prediction errors on held-out windows.', 'The percentage of robot trials that succeeded.', 'The physical distance from the block to its goal.'], answer: 0,
        why: 'The held-out error evaluates the velocity prediction objective. It is a different measurement from rollout overlap or goals reached.'},
      {task: 'Keep the error reduction between 47.7% and 47.8%, and reconstruct the reported mean overlap gain of 1.7 percentage points.', start: [0.737, 2.2, 6.3], active: [0, 1], goals: [[0, 47.7, 47.8], [1, 1.7, 1.7]],
        hint: 'Subtract the earlier 2.2% mean overlap from the later checkpoint’s reported mean.',
        question: 'Why were both checkpoints evaluated on the same 12 starting poses?', choices: ['It makes all test poses independent of each other.', 'It guarantees that either model reaches the success threshold.', 'It controls the starting conditions when comparing the checkpoints.'], answer: 2,
        why: 'Pairing starting poses reduces a source of comparison noise. It does not ensure success or replace evaluation on additional poses.'},
      {task: 'Reproduce all three findings. Reduce velocity error by 47.7–47.8%, improve mean overlap by 1.7 points, and make pose 200007 lose 6.3 points.', start: [0.737, 2.2, 6.3], active: [0, 1, 2], goals: [[0, 47.7, 47.8], [1, 1.7, 1.7], [2, -6.3, -6.3]],
        hint: 'An improved average can coexist with a worse individual trial. The later checkpoint finished this specific pose at 0% overlap.',
        question: 'Which conclusion is supported by this comparison?', choices: ['Every pose improved because the mean increased.', 'The later model improved the mean while regressing on at least one pose.', 'A 47.8% error reduction implies a 47.8% success rate.'], answer: 1,
        why: 'The aggregate and individual measurements answer different questions. The chapter also reports zero successful trials for both checkpoints in this 12-pose test.'}
    ]
  });

  add({
    id: 'flow-rl-with-both-policies', title: 'Balance value against a flow teacher',
    intro: 'Explore the value-versus-imitation idea behind the chapter’s Flow Q-Learning discussion. Score a scalar candidate action with an illustrative critic and a penalty for leaving the teacher’s example.',
    controls: [['Candidate action', -2, 2, 0.1, 'units'], ['Imitation weight', 0, 4, 0.25, 'points/unit²'], ['Flow teacher action', -1, 1, 0.25, 'units']],
    metrics: [['Illustrative critic score', 'points', 2], ['Teacher-distance penalty', 'points', 2], ['Net score', 'points', 2]],
    compute: ([action, weight, teacher]) => {
      const value = 4 - (action - 1.5) ** 2;
      const penalty = weight * (action - teacher) ** 2;
      return [value, penalty, value - penalty];
    },
    model: 'The illustrative critic is Q(a) = 4 − (a − 1.5)². Net score subtracts weight × (a − teacher)². This scalar proxy shows a tradeoff discussed in Flow Q-Learning. The real method learns its critic from data and trains a separate one-step policy with a flow-model reference. This calculator omits those learning algorithms and all environment dynamics.',
    levels: [
      {task: 'Find the candidate action that achieves the critic’s maximum score of 4 while the teacher stays at zero.', start: [0, 1, 0], active: [0], goals: [[0, 4, 4]],
        hint: 'The critic subtracts a squared distance from 4. Make that squared distance zero.',
        question: 'Why is the net score lower than the critic score at this action?', choices: ['The teacher-distance penalty vanishes away from the teacher.', 'The critic score is a measured Push-T success percentage.', 'The candidate action differs from the teacher, so the regularizer subtracts a cost.'], answer: 2,
        why: 'A high critic score can compete with staying close to the flow-model example. The net score includes both terms.'},
      {task: 'With the teacher still at zero, achieve a net score of at least 3.5 while keeping a positive teacher penalty between 0.2 and 0.3 points.', start: [1.5, 1, 0], active: [0, 1], goals: [[2, 3.5, null], [1, 0.2, 0.3]],
        hint: 'Try a candidate closer to the teacher, then reduce the imitation weight without setting its penalty to zero.',
        question: 'What does increasing the imitation weight favor in this model?', choices: ['Actions closer to the teacher, all else equal.', 'A larger exploration temperature in a diffusion sampler.', 'A guaranteed increase in measured environment reward.'], answer: 0,
        why: 'The weight multiplies squared distance from the teacher. It changes the scoring preference and does not establish a measured task outcome.'},
      {task: 'Bring the teacher closer to a high-value candidate. Obtain critic score at least 3.9, a positive teacher penalty of 0.05–0.1, and net score at least 3.8.', start: [1.5, 2, -1], active: [0, 1, 2], goals: [[0, 3.9, null], [1, 0.05, 0.1], [2, 3.8, null]],
        hint: 'Moving the teacher toward the critic’s preferred region can reduce disagreement without eliminating the penalty weight.',
        question: 'Which part supplies the deployed action in the chapter’s Flow Q-Learning description?', choices: ['The critic directly sends its scalar value to the motors.', 'A separately trained one-step policy supplies the action.', 'The comparison-price slider retrains the flow network.'], answer: 1,
        why: 'The flow model supplies an imitation reference and the critic supplies a value signal. A separate one-step policy learns the resulting action rule.'}
    ]
  });

  add({
    id: 'flow-reinforcement-learning', title: 'Update one horizon value',
    intro: 'Recreate the Q-learning update for choosing eight commands. Keep the old estimate at −0.02 points and distinguish the immediate overlap reward from the next-state estimate.',
    controls: [['Immediate overlap reward', -20, 20, 0.01, 'points'], ['Next-state bootstrap value', -5, 5, 0.01, 'points'], ['Learning rate', 0, 1, 0.05, '']],
    metrics: [['Update target', 'points', 3], ['Updated Q(8)', 'points', 3], ['Bootstrap contribution', 'points', 2]],
    compute: ([reward, next, rate]) => {
      const target = reward + next;
      return [target, -0.02 + rate * (target + 0.02), next];
    },
    model: 'For this undiscounted finite trial, target = reward + next-state value and new Q = old Q + learning rate × (target − old Q). Set the bootstrap to zero for a terminal transition. The fixed old Q and example inputs are rounded values displayed in the lesson. They give 1.254 after the 10% update, close to the recorded result described as about 1.26.',
    levels: [
      {task: 'Use the fixed next-state value 0.68 and learning rate 0.1 to reach target 12.72 and an updated estimate between 1.25 and 1.26.', start: [0, 0.68, 0.1], active: [0], goals: [[0, 12.72, 12.72], [1, 1.25, 1.26]],
        hint: 'Subtract the next-state contribution from the required target to recover the immediate reward.',
        question: 'What does the added 0.68 represent?', choices: ['Another estimate of overlap gain available after the next state.', 'An overlap gain already observed in the same eight commands.', 'The learning rate used to scale the update.'], answer: 0,
        why: 'The immediate reward describes what just happened. The bootstrap estimates additional return after that transition.'},
      {task: 'Model a terminal transition with reward 6. Remove the bootstrap so the target is 6 and the updated estimate is 0.582.', start: [12.04, 0.68, 0.1], active: [1, 0], goals: [[2, 0, 0], [0, 6, 6], [1, 0.582, 0.582]],
        hint: 'The last group of commands has no future trial rewards to bootstrap. Keep the learning rate fixed.',
        question: 'Why is the terminal bootstrap zero?', choices: ['The old estimate must be discarded at every transition.', 'There are no remaining rewards after the trial ends.', 'The last reward is always zero.'], answer: 1,
        why: 'A terminal transition ends the return being estimated. Its immediate reward can still be positive or negative.'},
      {task: 'Return to target 12.72 with bootstrap 0.68. Move the old estimate halfway toward that target to obtain Q(8) = 6.35.', start: [12.04, 0.68, 0.1], active: [2, 0, 1], goals: [[1, 6.35, 6.35], [0, 12.72, 12.72], [2, 0.68, 0.68]],
        hint: 'A learning rate is the fraction of the gap between the old estimate and the target that this update closes.',
        question: 'Does the larger updated estimate establish that this horizon is reliably better?', choices: ['Yes. A larger learning rate makes an estimate more certain.', 'Yes. One transition evaluates every starting pose.', 'No. The update follows one target and can also amplify noisy evidence.'], answer: 2,
        why: 'A faster update changes how much the table trusts the latest target. Reliable comparison still depends on repeated experience and evaluation on unseen poses.'}
    ]
  });

  add({
    id: 'flow-planning-cost', title: 'Find the price of a saved plan',
    intro: 'Compare a controller that saves plans with one that achieves more overlap. Start from the chapter’s rounded mean difference between the one-point and no-charge learners.',
    controls: [['Comparison price', 0, 3, 0.1, 'points/plan'], ['Plans saved per pose', 0.1, 2, 0.01, 'plans'], ['Overlap sacrificed', 0, 3, 0.01, 'percentage points']],
    metrics: [['Net advantage of saving plans', 'points', 2], ['Model calls saved per pose', 'calls', 2], ['Break-even comparison price', 'points/plan', 3]],
    compute: ([price, saved, lost]) => [price * saved - lost, 8 * saved, lost / saved],
    model: 'The reported rounded differences are 0.78 fewer plans and 1.51 fewer overlap percentage points for the one-point learner. Net advantage = comparison price × plans saved − overlap sacrificed. Break-even price = overlap sacrificed / plans saved. Each plan uses eight model calls. Fractional plans and calls are means per pose. Changing the last two inputs explores hypothetical comparisons, while changing the price only re-scores outcomes.',
    levels: [
      {task: 'Keep the recorded differences fixed and find a comparison price where saving plans has a nonnegative net advantage.', start: [0, 0.78, 1.51], active: [0], goals: [[0, 0, null]],
        hint: 'The savings must pay back 1.51 points. Compare 1.51 / 0.78 with the available price increments.',
        question: 'Does moving the comparison price change the recorded robot paths?', choices: ['Yes. It immediately trains a new horizon policy.', 'No. It changes the score assigned to outcomes already recorded.', 'Yes. It removes model calls from the original run.'], answer: 1,
        why: 'A comparison price evaluates fixed outcomes. A training charge can change learned behavior only through a separate training run.'},
      {task: 'Explore a hypothetical controller that saves 12 model calls per pose while sacrificing the same 1.51 overlap points. Set its net advantage to 0.29 points.', start: [0, 0.78, 1.51], active: [1, 0], goals: [[1, 12, 12], [0, 0.29, 0.29]],
        hint: 'Eight calls make one plan. Convert the saved-call target to plans before choosing the comparison price.',
        question: 'Why can a controller that saves more plans break even at a lower price for the same overlap loss?', choices: ['The same loss is spread over a larger amount of saved planning.', 'A fractional mean plan uses a fraction of the neural network.', 'The training charge guarantees monotonic plan savings.'], answer: 0,
        why: 'The break-even price divides lost overlap by saved plans. The chapter’s measured controllers also show why higher training charges do not guarantee monotonic savings.'},
      {task: 'Construct a break-even comparison with eight model calls saved per pose. Tie the net scores at a comparison price of 1.5 points per plan.', start: [1, 0.78, 1.51], active: [2, 1, 0], goals: [[2, 1.5, 1.5], [1, 8, 8], [0, 0, 0]],
        hint: 'Eight saved calls mean one saved plan. At a tie, the value of that saving exactly pays for the overlap sacrificed.',
        question: 'What does a tied mean net score establish?', choices: ['Both controllers succeeded on every pose.', 'Their individual paths and overlaps were identical.', 'They are equal under this particular average scoring tradeoff.'], answer: 2,
        why: 'Equal averages under one comparison price can hide different outcomes across poses. The chapter reports no successful trials among these controllers on its 32-pose test.'}
    ]
  });
})();
