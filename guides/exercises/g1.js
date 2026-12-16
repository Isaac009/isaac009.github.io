/* G1 simulation exercises derived from the accompanying lesson calculations. */
(() => {
  'use strict';
  const add = globalThis.FieldExercises.add;

  add({
    id: 'g1-index', title: 'Budget the control stack',
    intro: 'The policy chooses targets while the interface republishes motor commands. Give each layer its own clock and leave time for inference.',
    controls: [['Policy frequency', 25, 100, 5, 'Hz'], ['Command frequency', 100, 1000, 50, 'Hz'], ['Assumed inference time', 1, 25, 1, 'ms']],
    metrics: [['Policy period', 'ms', 2], ['Commands per policy decision', '', 2], ['Time left after inference', 'ms', 2]],
    compute: ([policy, commands, inference]) => [1000 / policy, commands / policy, 1000 / policy - inference],
    model: 'Policy period is 1000 divided by policy frequency. Commands per decision is command frequency divided by policy frequency. Remaining time is the period minus assumed inference time. The later lessons use a 50 Hz policy and 500 Hz command publishing. This arithmetic assumes independent periodic loops and omits communication, scheduling, and sensor processing. A positive budget does not establish real-time performance.',
    levels: [
      {
        task: 'Set the policy period to 20 ms while the interface continues publishing at 500 Hz.',
        start: [25, 500, 5], active: [0], goals: [[0, 20, 20]],
        hint: 'Convert milliseconds to seconds before taking the reciprocal.',
        question: 'What does a 20 ms policy period mean?',
        choices: ['The policy chooses new targets 50 times per second.', 'Every motor receives only one command per second.', 'The physics engine also has to use a 20 ms step.'], answer: 0,
        why: 'One second contains fifty 20 ms periods. The physics and command-publishing loops can run faster than the policy.'
      },
      {
        task: 'Keep a 20 ms policy period and arrange exactly 10 command publications per policy decision.',
        start: [25, 250, 5], active: [0, 1], goals: [[0, 20, 20], [1, 10, 10]],
        hint: 'The publication frequency must be ten times the policy frequency.',
        question: 'Do ten publications require ten fresh network predictions?',
        choices: ['Yes, publishing a message automatically runs the network.', 'No, the interface can keep publishing the latest targets.', 'No, because the policy stops once the first command is sent.'], answer: 1,
        why: 'The interface can repeat the most recent targets between policy updates. Keeping that interface active does not create additional observations or predictions.'
      },
      {
        task: 'Design a 20 ms policy cycle with 10–20 command publications per decision. Choose an inference workload that leaves 8–10 ms for the rest of the cycle.',
        start: [25, 250, 20], active: [0, 1, 2], goals: [[0, 20, 20], [1, 10, 20], [2, 8, 10]],
        hint: 'At a fixed period, every additional millisecond of inference removes one millisecond from the remaining budget.',
        question: 'Does meeting this budget prove that the deployed loop meets every deadline?',
        choices: ['Yes, an average calculation bounds every scheduling delay.', 'Yes, a faster command publisher eliminates inference delays.', 'No, communication, other work, and timing variation still need measurement.'], answer: 2,
        why: 'This is a budget for a simplified periodic schedule. A real timing test must include the other work and the variation around the assumed inference time.'
      }
    ]
  });

  add({
    id: 'g1-simulator', title: 'Feel the support band',
    intro: 'The simulator can suspend the torso on a spring and damper. Change extension and motion to separate their contributions to the support force.',
    controls: [['Band extension', 0, 2, 0.05, 'm'], ['Band-axis velocity', -1, 1, 0.05, 'm/s'], ['Damping coefficient', 0, 200, 10, 'N·s/m']],
    metrics: [['Spring contribution', 'N', 1], ['Damping contribution', 'N', 1], ['Combined band force', 'N', 1]],
    compute: ([extension, velocity, damping]) => [200 * extension, -damping * velocity, 200 * extension - damping * velocity],
    model: 'This snapshot uses the lesson’s band equation F = 200 × extension − damping × velocity. Extension is distance minus the band length. Velocity is signed along the convention in that equation. The default damping is 100 N·s/m. Geometry, gravity, contacts, and body acceleration are omitted, so these numbers do not predict a suspended pose or balance.',
    levels: [
      {
        task: 'With no motion along the band, produce a combined force of 300 N by changing its extension.',
        start: [0.5, 0, 100], active: [0], goals: [[2, 300, 300]],
        hint: 'With zero velocity, only the 200 N/m spring contributes.',
        question: 'Why is the damping contribution zero here?',
        choices: ['Damping only acts when the spring is fully stretched.', 'The damping term is proportional to velocity, which is zero.', 'The simulator removes damping whenever the robot is suspended.'], answer: 1,
        why: 'The damping term is −c times velocity. Changing the damping coefficient cannot create a static force when that velocity is zero.'
      },
      {
        task: 'Make the spring contribute 400 N while the combined force is only 300 N. Use motion along the band to account for the difference.',
        start: [1, 0, 100], active: [0, 1], goals: [[0, 400, 400], [2, 300, 300]],
        hint: 'The damper must contribute −100 N. Its coefficient is fixed at 100 N·s/m.',
        question: 'What does the negative damping contribution tell you?',
        choices: ['The damper opposes the positive band-axis motion in this convention.', 'The spring has negative stiffness.', 'The robot must already have fallen.'], answer: 0,
        why: 'A positive signed velocity makes −c times velocity negative. This says how the damping term acts in the equation, not what pose the whole robot reaches.'
      },
      {
        task: 'Reach 340–350 N of combined force with no more than 300 N from the spring. Arrange for the damper to supply at least 50 N of the total.',
        start: [1, 0.5, 100], active: [0, 1, 2], goals: [[2, 340, 350], [0, null, 300], [1, 50, null]],
        hint: 'A positive damping contribution requires negative velocity in this equation. Balance extension, velocity, and damping rather than raising stiffness.',
        question: 'Will that extra damping contribution remain after the torso stops moving along the band?',
        choices: ['Yes, damping stores the force permanently.', 'Yes, reaching the target force locks the band.', 'No, the damping contribution vanishes as the velocity reaches zero.'], answer: 2,
        why: 'The extra force depends on current motion. A static equilibrium must be analyzed with the velocity-dependent term removed and the other forces included.'
      }
    ]
  });

  add({
    id: 'g1-low-level', title: 'Trace a motor torque request',
    intro: 'Use the elbow’s 25 N·m limit to distinguish requested torque from applied torque. Then inspect how damping interacts with the simulator’s time step.',
    controls: [['Position error', 0, 1, 0.05, 'rad'], ['Stiffness kp', 0, 100, 5, 'N·m/rad'], ['Damping kd', 0, 20, 0.5, 'N·m·s/rad']],
    metrics: [['Requested torque', 'N·m', 2], ['Clipped torque', 'N·m', 2], ['Damping step ratio', '', 3]],
    compute: ([error, kp, kd]) => {
      const requested = kp * error - 2 * kd;
      return [requested, Math.max(-25, Math.min(25, requested)), kd * 0.005 / 0.0445];
    },
    model: 'This single snapshot sets measured velocity to +2 rad/s, target velocity to zero, and feed-forward torque to zero. Requested torque is kp × position error − 2kd and is clipped to ±25 N·m. The damping step ratio is kd × 0.005 / 0.0445, using the lesson’s 5 ms step and elbow inertia. A ratio below 2 is the isolated explicit-damping condition, not a stability guarantee for the complete PD robot.',
    levels: [
      {
        task: 'Choose a position error that requests 10 N·m with kp = 40 and kd = 1.',
        start: [0.5, 40, 1], active: [0], goals: [[0, 10, 10]],
        hint: 'The velocity term subtracts 2 N·m from the spring term.',
        question: 'Why does the request differ from kp times the position error?',
        choices: ['Clipping always subtracts 2 N·m.', 'The position error is measured in degrees.', 'The damping term opposes the measured positive joint velocity.'], answer: 2,
        why: 'Target velocity is zero while the joint is moving at +2 rad/s. The derivative term is therefore kd × (0 − 2), before any torque clipping occurs.'
      },
      {
        task: 'Request 30 N·m while observing the elbow apply only 25 N·m. Change the position error and stiffness.',
        start: [0.5, 40, 1], active: [0, 1], goals: [[0, 30, 30], [1, 25, 25]],
        hint: 'Create a 32 N·m spring contribution to overcome the fixed 2 N·m damping contribution.',
        question: 'What happens if you keep increasing the positive request beyond this point?',
        choices: ['The applied torque stays at the modeled 25 N·m limit.', 'The applied torque rises without a limit.', 'The position target becomes a velocity target.'], answer: 0,
        why: 'The command is saturated at the elbow’s torque limit. More requested torque does not produce more applied torque in this snapshot.'
      },
      {
        task: 'Keep requested and applied torque between 10 and 20 N·m. At the same time, put the damping step ratio between 0.8 and 1.2.',
        start: [0.5, 80, 20], active: [0, 1, 2], goals: [[0, 10, 20], [1, 10, 20], [2, 0.8, 1.2]],
        hint: 'Start with a damping coefficient near 8 N·m·s/rad, then restore a positive torque with the spring term.',
        question: 'What can you conclude from this damping step ratio?',
        choices: ['The complete robot is guaranteed stable.', 'The isolated damping update meets the stated bound, but the full system still needs testing.', 'The simulator can now use an arbitrarily large time step.'], answer: 1,
        why: 'The ratio checks only one numerical effect. Stiffness, contact, delays, clipping, and the integration method still matter for the full controller.'
      }
    ]
  });

  add({
    id: 'g1-walking-policy', title: 'Decode a knee action',
    intro: 'The walker turns a network action into an offset from its 0.67 rad knee pose. Compare the new target with the preceding target without assuming the knee instantly reaches either one.',
    controls: [['New action', -1, 1, 0.05, ''], ['Action scale', 0.1, 1, 0.05, 'rad'], ['Previous action', -1, 1, 0.05, '']],
    metrics: [['Knee target', 'rad', 3], ['Maximum offset for |action| ≤ 1', 'rad', 2], ['Change from previous target', 'rad', 3]],
    compute: ([action, scale, previous]) => [0.67 + scale * action, scale, scale * Math.abs(action - previous)],
    model: 'Target angle is 0.67 + scale × action. The preceding target uses the same pose and scale with the previous action. The maximum offset shown assumes actions stay within the exercise’s range of −1 to +1. This decodes targets only. It does not integrate joint motion, model actuator torque, or establish that a changed action scale preserves a trained gait.',
    levels: [
      {
        task: 'With the lesson’s 0.5 rad action scale, make the new knee target exactly 0.92 rad.',
        start: [0, 0.5, 0], active: [0], goals: [[0, 0.92, 0.92]],
        hint: 'First find the target’s offset from 0.67 rad, then divide by the action scale.',
        question: 'What does an action of zero request?',
        choices: ['The default 0.67 rad knee pose.', 'A zero-radian knee angle.', 'Zero torque at the knee.'], answer: 0,
        why: 'The network action is an offset from the default pose. Position actuators still determine the torque required to pursue that pose.'
      },
      {
        task: 'Keep the target at 0.92 rad while reducing the maximum offset for a unit action to 0.25 rad.',
        start: [0.5, 0.5, 0], active: [0, 1], goals: [[0, 0.92, 0.92], [1, 0.25, 0.25]],
        hint: 'Reducing the scale means a larger network action is needed for the same target offset.',
        question: 'Why is the same network action insufficient after halving the scale?',
        choices: ['The default pose doubles automatically.', 'The measured knee angle becomes the action.', 'The same action now produces only half the target offset.'], answer: 2,
        why: 'The offset is the product of action and scale. Changing the scale changes what every output means and can alter the behavior of a trained policy.'
      },
      {
        task: 'Keep the 0.92 rad target and 0.25 rad maximum offset, but make the target change from the previous action no larger than 0.05 rad.',
        start: [0.5, 0.5, -1], active: [0, 1, 2], goals: [[0, 0.92, 0.92], [1, 0.25, 0.25], [2, 0, 0.05]],
        hint: 'With the target and scale fixed, bring the previous action close to the new action.',
        question: 'Does a small change in target prove the measured knee follows it without lag?',
        choices: ['Yes, target angle and measured angle are the same quantity.', 'No, the target change is a command property and the joint has its own dynamics.', 'Yes, previous actions remove the need for joint sensors.'], answer: 1,
        why: 'The lesson’s recorded knee lags its target and moves through a smaller range. Smooth target changes do not remove inertia, gravity, or actuator dynamics.'
      }
    ]
  });

  add({
    id: 'g1-training', title: 'Audit a walking reward',
    intro: 'Explore the exponential speed reward and the cost of ending an episode early. Keep the assumptions visible while comparing a high score with a successful walk.',
    controls: [['Constant speed error', 0, 1, 0.05, 'm/s'], ['Tracking width σ', 0.05, 1, 0.05, 'm²/s²'], ['Episode duration', 1, 20, 1, 's']],
    metrics: [['Linear tracking reward', '', 3], ['Simplified episode return', '', 2], ['Termination penalty', '', 1]],
    compute: ([error, width, duration]) => {
      const tracking = Math.exp(-error * error / width);
      const penalty = duration < 20 ? 2 : 0;
      return [tracking, duration * (tracking + 0.75 + 1) - penalty, penalty];
    },
    model: 'Linear tracking reward is exp(−error² / σ). Angular and foot-phase tracking are assumed perfect, contributing 0.75 and 1.0. Multiplying their sum by duration sums constant rewards over 20 ms steps. A run shorter than 20 s is assumed to end in a fall and loses 100 × 0.02 = 2 points. A 20 s run reaches its time limit without that penalty. All other reward terms are omitted. This is reward arithmetic, not a prediction of learning or locomotion.',
    levels: [
      {
        task: 'With σ = 0.25, reduce the constant speed error until the linear tracking reward is at least 0.95.',
        start: [0.4, 0.25, 20], active: [0], goals: [[0, 0.95, 1]],
        hint: 'The exponent approaches zero as the speed error approaches zero.',
        question: 'What is the largest possible value of this tracking reward?',
        choices: ['It grows without bound as the error decreases.', 'One, reached at zero error.', 'The episode duration in seconds.'], answer: 1,
        why: 'The exponent is nonpositive, so the exponential cannot exceed one. Episode duration affects the sum of rewards, not the maximum of this single term.'
      },
      {
        task: 'Adjust error and reward width to make linear tracking reward 0.40–0.50. With a full 20 s episode, keep the simplified return between 43 and 45.',
        start: [0.2, 0.25, 20], active: [0, 1], goals: [[0, 0.4, 0.5], [1, 43, 45]],
        hint: 'For a fixed nonzero error, a smaller width makes the exponent more negative.',
        question: 'What does narrowing σ do for the same nonzero speed error?',
        choices: ['It makes the reward less forgiving of that error.', 'It increases the robot’s measured speed automatically.', 'It removes the need to evaluate tracking.'], answer: 0,
        why: 'A smaller denominator produces a more negative exponent. This changes the reward landscape, but only a new training and evaluation run can show the resulting behavior.'
      },
      {
        task: 'Construct a run that incurs the 2-point termination penalty yet still earns a simplified return of at least 40, with linear tracking reward at least 0.85.',
        start: [0.6, 0.25, 10], active: [0, 1, 2], goals: [[2, 2, 2], [1, 40, null], [0, 0.85, 1]],
        hint: 'A relatively long episode can accumulate many tracking rewards before a fall. It must end before 20 s to receive the penalty in this model.',
        question: 'What does this result say about evaluating a walking policy?',
        choices: ['A high return guarantees the robot never falls.', 'The fall penalty has no effect on the score.', 'Return should be accompanied by survival and task-specific measurements.'], answer: 2,
        why: 'A score can include substantial reward earned before a failure. Survival, velocity tracking, drift, and other outcomes reveal behavior that one aggregate return can conceal.'
      }
    ]
  });

  add({
    id: 'g1-testing', title: 'Predict a commanded arc',
    intro: 'The lesson’s 0.8 m/s forward command and 0.4 rad/s turn command describe a 2 m circle. Predict the ideal path before comparing it with recorded walking.',
    controls: [['Turn rate', 0.05, 1, 0.05, 'rad/s'], ['Forward speed', 0.1, 1, 0.1, 'm/s'], ['Run duration', 1, 20, 1, 's']],
    metrics: [['Ideal radius', 'm', 2], ['Accumulated heading change', '°', 2], ['Distance from starting point', 'm', 3]],
    compute: ([turn, speed, duration]) => {
      const radius = speed / turn, angle = turn * duration;
      return [radius, angle * 180 / Math.PI, 2 * radius * Math.abs(Math.sin(angle / 2))];
    },
    model: 'For constant body-frame forward speed v and positive turn rate ω, the ideal radius is v / ω. Heading change is ω × time. Distance from the starting point is 2 × radius × |sin(heading change / 2)|. This is a kinematic reference with perfect tracking, no slip, and no falls. It is not a replay or a prediction of either learned policy’s actual path.',
    levels: [
      {
        task: 'At a forward speed of 0.8 m/s, choose a turn rate that gives a 2 m ideal radius.',
        start: [0.2, 0.8, 10], active: [0], goals: [[0, 2, 2]],
        hint: 'Divide forward speed by the desired radius to obtain the turn rate.',
        question: 'Why does this constant body-frame command trace a curve?',
        choices: ['The robot’s forward direction rotates as it turns.', 'A fixed forward speed always means a fixed world direction.', 'The command directly specifies a world-frame goal point.'], answer: 0,
        why: 'Forward is defined in the rotating body frame. Maintaining both forward speed and nonzero yaw rate therefore traces an arc in world coordinates.'
      },
      {
        task: 'Keep the radius at 2 m but accumulate only 114–116° of heading change during the fixed 10 s run.',
        start: [0.4, 0.8, 10], active: [0, 1], goals: [[0, 2, 2], [1, 114, 116]],
        hint: 'Reduce the turn rate and forward speed by the same factor to preserve their ratio.',
        question: 'What happens to radius when both speeds are halved?',
        choices: ['It doubles because the robot travels more slowly.', 'It halves because the robot turns more slowly.', 'It stays the same because v / ω stays the same.'], answer: 2,
        why: 'The curvature is unchanged, while the arc is traversed more slowly. Duration and angular speed determine how much of the circle is completed.'
      },
      {
        task: 'Complete nearly one 2 m-radius circle in at most 20 s. Accumulate 350–370° of heading change and finish within 0.10 m of the starting point.',
        start: [0.4, 0.8, 10], active: [0, 1, 2], goals: [[0, 2, 2], [1, 350, 370], [2, 0, 0.1]],
        hint: 'Aim for turn rate × duration close to 2π, while keeping forward speed equal to twice the turn rate.',
        question: 'Why measure heading change as well as final distance from the start?',
        choices: ['A small final distance proves perfect speed tracking.', 'Standing still and completing a circle can both end near the start.', 'Heading measurements replace the need for a repeated test.'], answer: 1,
        why: 'Endpoint distance alone cannot distinguish those behaviors. A useful scorecard records the motion requested and the path, heading, and survival actually observed.'
      }
    ]
  });

  add({
    id: 'g1-following', title: 'Question an unseen-person prediction',
    intro: 'The follower extrapolates a tracked person while they are outside the camera view. Explore how a small velocity error and unmodeled acceleration grow with time.',
    controls: [['Time out of view', 0, 10, 0.5, 's'], ['Assumed velocity error bound', 0, 0.2, 0.01, 'm/s'], ['Assumed acceleration bound', 0, 0.2, 0.01, 'm/s²']],
    metrics: [['Predicted travel at 0.4 m/s', 'm', 2], ['Position error bound', 'm', 3], ['Acceleration contribution', 'm', 3]],
    compute: ([time, velocityError, acceleration]) => {
      const accelerationError = 0.5 * acceleration * time * time;
      return [0.4 * time, velocityError * time + accelerationError, accelerationError];
    },
    model: 'The predicted person travels at a constant 0.4 m/s, within the scripted speeds described in the lesson. Assuming zero initial position error, bounded velocity error e, and bounded unmodeled acceleration a, the position-error magnitude is bounded by e × time + 0.5 × a × time². This worst-case arithmetic is not the tracker’s Kalman covariance or a measured error. If the assumed bounds do not hold, neither does this guarantee.',
    levels: [
      {
        task: 'Choose an unseen interval for which the constant-velocity prediction moves the person exactly 2 m.',
        start: [1, 0.05, 0], active: [0], goals: [[0, 2, 2]],
        hint: 'Travel is speed multiplied by elapsed time.',
        question: 'What assumption makes this straight-line prediction possible?',
        choices: ['The camera continues measuring the person while they are unseen.', 'The person’s velocity is assumed to remain constant.', 'The tracker knows the person’s future decisions.'], answer: 1,
        why: 'The tracker extrapolates its velocity estimate when measurements are missing. That assumption can work for the scripted path but may fail when a person turns or stops.'
      },
      {
        task: 'Predict at least 1.6 m of travel while keeping the position-error bound no larger than 0.20 m. Acceleration remains zero for this challenge.',
        start: [5, 0.05, 0], active: [0, 1], goals: [[0, 1.6, null], [1, 0, 0.2]],
        hint: 'The required travel sets a minimum unseen interval. At that interval, work backward from the error budget to the allowable velocity error.',
        question: 'What happens to the velocity-error contribution if time out of view doubles?',
        choices: ['It halves because more time smooths the estimate.', 'It remains fixed until the person reappears.', 'It doubles under this constant error-bound assumption.'], answer: 2,
        why: 'The contribution is velocity error multiplied by time. A small velocity error can become a substantial position error during a long occlusion.'
      },
      {
        task: 'Predict at least 2.4 m of travel and include at least 0.18 m of possible error from acceleration. Keep the combined position-error bound at or below 0.50 m.',
        start: [6, 0.05, 0.05], active: [0, 1, 2], goals: [[0, 2.4, null], [2, 0.18, null], [1, 0, 0.5]],
        hint: 'Acceleration error grows with time squared. A longer horizon consumes the budget much faster than velocity error alone.',
        question: 'Does meeting this bound establish that a real person will be within 0.50 m of the prediction?',
        choices: ['Only if the assumed motion bounds and initial-error assumption are valid.', 'Yes, because every Kalman filter guarantees that distance.', 'Yes, because the source lesson allows predictions for up to 10 s.'], answer: 0,
        why: 'The bound is conditional on the assumptions. The lesson’s 10 s prediction horizon is a design choice for its scripted people, not a guarantee for arbitrary unseen human motion.'
      }
    ]
  });
})();
