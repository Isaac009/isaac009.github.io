/* Lessons 5–8: examples and constants come from this workspace's ROS packages. */
(() => {
  const control = (key, label, min, max, step, value, unit = '') => ({key, label, min, max, step, value, unit});
  const metric = (key, label, unit = '', digits = 2) => ({key, label, unit, digits});
  const requirement = (key, min, max, label) => ({key, min, max, label});
  const option = (text, explanation) => ({text, explanation});
  const shell = 'source ~/ros-course/ros_env.sh\n';
  const docs = 'https://docs.ros.org/en/jazzy/';

  globalThis.ROS_GUIDE_LESSONS ||= [];
  globalThis.ROS_GUIDE_LESSONS.push(
    {
      id: 'motion', order: 5, level: 'Intermediate',
      title: 'Close the loop with turtlesim',
      summary: 'Use pose feedback to turn a target position into a changing velocity command.',
      objective: 'Explain the steering gate, tune proportional gains, and distinguish open-loop motion from feedback control.',
      sections: [
        {
          title: 'A command is not a destination',
          paragraphs: [
            'The local circle node publishes the same Twist every 0.1 seconds. Its speed and turn_rate parameters choose forward speed and angular speed; turtlesim interprets linear.x and angular.z. This is open-loop control: circle never subscribes to the turtle’s pose, so moving the turtle elsewhere does not change its commands.',
            'The go_to_goal node adds a subscription to /turtle1/pose. Its callback remembers the newest Pose, and a separate 20 Hz timer computes the next command. It sends nothing until a pose has arrived. The controller can now react to where the turtle actually is.'
          ],
          codeLabel: 'The two event sources in go_to_goal.py',
          code: "self.create_subscription(Pose, '/turtle1/pose', self.on_pose, 10)\nself.create_timer(0.05, self.control)\n\ndef on_pose(self, msg):\n    self.pose = msg"
        },
        {
          title: 'Turn first, then approach',
          paragraphs: [
            'Subtract the current position from the goal to obtain dx and dy. hypot(dx, dy) gives distance; atan2(dy, dx) gives the direction of the goal. Wrap the difference from the current heading with atan2(sin(error), cos(error)) so crossing ±π does not command an almost-full revolution.',
            'Check the stopping condition first: when distance is below the tolerance, the node publishes a zero Twist and logs Arrived once. Both forward and turning commands are zero, even if a heading error remains. Otherwise, angular speed is k_angular times the wrapped error in radians.',
            'Outside the stopping tolerance, forward motion is enabled only when the absolute heading error is less than 0.5 radians, about 28.6 degrees. Then linear speed is the smaller of k_linear × distance and 2.0; otherwise it is zero. Increasing a gain changes commands; it does not establish that a sampled control loop is stable.'
          ],
          codeLabel: 'The command rule, with arrival logging omitted',
          code: 'heading_error = math.atan2(math.sin(target_heading - self.pose.theta),\n                           math.cos(target_heading - self.pose.theta))\ncmd = Twist()  # Both commands start at zero.\nif distance < tolerance:\n    self.pub.publish(cmd)\n    return\ncmd.angular.z = k_angular * heading_error\nif abs(heading_error) < 0.5:\n    cmd.linear.x = min(k_linear * distance, 2.0)\nself.pub.publish(cmd)'
        },
        {
          title: 'Know which parameters actually won',
          paragraphs: [
            'Running go_to_goal directly uses goal (8, 8), tolerance 0.1, k_linear 0.5, and k_angular 20.0 unless you override them. turtle_goal.launch.py first loads config/go_to_goal.yaml, then overrides goal_x, goal_y, and k_angular from launch arguments. Its default launch arguments are (8, 8) and k_angular 4.0; the YAML supplies k_linear 1.5 and tolerance 0.1.',
            'Read the running node with ros2 param get instead of assuming that a Python default, a YAML value, and a launch argument are identical. This controller reads its parameter values inside every timer callback, so changing a gain or goal at runtime affects the next calculation.'
          ]
        },
        {
          title: 'Debug the loop in order',
          paragraphs: [
            'If the turtle does not move, verify /turtle1/pose exists and is updating, then inspect /turtle1/cmd_vel. Zero forward speed with a large heading error is the intended steering gate. A zero command near the goal is the tolerance condition. A goal outside the turtlesim arena cannot be reached just by increasing the gain.',
            'Stop circle, teleop, the action server, or a previous launch before running this experiment. Multiple publishers on /turtle1/cmd_vel compete; the most recent message wins. ros2 topic info /turtle1/cmd_vel --verbose identifies the publishers. Close this launch with Ctrl+C before the next lesson.'
          ]
        }
      ],
      commands: [
        {title: 'Terminal 1 · Start one simulator and controller', code: shell + '# Stop earlier turtlesim launches and command publishers first.\nros2 launch turtle_play turtle_goal.launch.py goal_x:=8.0 goal_y:=8.0 k_angular:=4.0', expect: 'A turtlesim window opens. The controller steers toward (8, 8), then publishes zero commands and logs Arrived. Leave this launch running while you use Terminal 2.'},
        {title: 'Terminal 2 · Inspect the running loop', code: shell + 'ros2 param get /go_to_goal k_linear\nros2 param get /go_to_goal k_angular\nros2 topic echo /turtle1/cmd_vel --once\nros2 topic info /turtle1/cmd_vel --verbose', expect: 'The launch uses k_linear 1.5 and k_angular 4.0. There should be one controller publisher; a completed approach produces a zero Twist.'},
        {title: 'Terminal 2 · Send the turtle to a new goal', code: shell + 'ros2 param set /go_to_goal goal_x 3.0\nros2 param set /go_to_goal goal_y 3.0', expect: 'The turtle starts a new approach without restarting the node. The two parameter updates are separate, so it may briefly steer toward the intermediate goal.'},
        {title: 'Optional comparison · Terminal 1: replace the goal launch', code: shell + '# Close the goal launch with Ctrl+C first.\nros2 run turtlesim turtlesim_node', expect: 'A fresh simulator opens with no automatic controller. Leave it running for the next command.'},
        {title: 'Optional comparison · Terminal 2: drive an open-loop circle', code: shell + 'ros2 run turtle_play circle --ros-args -p speed:=1.0 -p turn_rate:=0.5', expect: 'With only circle commanding the turtle, the nominal radius is speed / turn_rate = 2 turtlesim distance units. There is no goal-position feedback. Stop circle and turtlesim with Ctrl+C in their respective terminals before the next lesson.'}
      ],
      sourceFiles: ['ros2_ws/src/turtle_play/turtle_play/go_to_goal.py', 'ros2_ws/src/turtle_play/turtle_play/circle.py', 'ros2_ws/src/turtle_play/launch/turtle_goal.launch.py', 'ros2_ws/src/turtle_play/config/go_to_goal.yaml'],
      resources: [{title: 'ROS 2 Jazzy: understanding topics', url: docs + 'Tutorials/Beginner-CLI-Tools/Understanding-ROS2-Topics/Understanding-ROS2-Topics.html'}, {title: 'ROS 2 Jazzy: understanding parameters', url: docs + 'Tutorials/Beginner-CLI-Tools/Understanding-ROS2-Parameters/Understanding-ROS2-Parameters.html'}],
      experiment: {
        title: 'Make one steering decision',
        intro: 'Adjust the heading error, distance, and angular gain. This lab holds k_linear at 0.5 and the stopping tolerance at 0.1 distance units. The terminal launch below uses k_linear = 1.5, so its forward commands can be faster at the same distance.',
        lessonHref: '#concept', lessonLabel: 'Review the lesson',
        modelNote: 'This is one controller calculation, using the direct node’s k_linear = 0.5 and tolerance = 0.1. The next-error estimate holds the target bearing fixed for 50 ms; a moving turtle changes that bearing. It is not a full turtlesim rollout or a stability test.',
        formula: 'Use the wrapped error in radians. If distance < 0.1, both v = 0 and ω = 0. Otherwise, ω = kθ × error; v = min(0.5 × distance, 2) when |error| < 0.5 rad, and v = 0 otherwise. Next absolute fixed-bearing error = |error − 0.05 × ω| × 180/π degrees. When stopped, the heading error stays unchanged.',
        controls: [control('heading', 'Heading error', -180, 180, 5, 60, '°'), control('distance', 'Distance to goal', 0, 6, 0.1, 3, 'units'), control('gain', 'Angular gain', 0.5, 20, 0.5, 4, 's⁻¹')],
        metrics: [metric('linearSpeed', 'Forward command', 'units/s'), metric('angularSpeed', 'Turning command', 'rad/s'), metric('nextErrorAbs', 'Next fixed-bearing error', '°')],
        plot: {x: 'heading', y: 'linearSpeed'},
        compute(v) {
          const error = Math.atan2(Math.sin(v.heading * Math.PI / 180), Math.cos(v.heading * Math.PI / 180));
          const stopped = v.distance < 0.1;
          const angularSpeed = stopped ? 0 : v.gain * error;
          return {linearSpeed: stopped || Math.abs(error) >= 0.5 ? 0 : Math.min(0.5 * v.distance, 2), angularSpeed, angularAbs: Math.abs(angularSpeed), headingAbs: Math.abs(v.heading), nextErrorAbs: Math.abs(error - angularSpeed * 0.05) * 180 / Math.PI};
        },
        levels: [
          {
            title: 'Open the steering gate', task: 'Turn the heading toward the goal until the turtle can move forward at 1.5 units/s without requesting more than 1.5 rad/s of turning.', active: ['heading'], initial: {heading: 60, distance: 3, gain: 4},
            requirements: [requirement('linearSpeed', 1.49, 1.51, 'Forward command is 1.5 units/s'), requirement('angularAbs', 0, 1.5, 'Turning magnitude is at most 1.5 rad/s')],
            question: 'Why was the forward command zero at a 60° heading error?',
            options: [option('The heading gate makes it turn before driving.', 'The code permits forward motion only below 0.5 rad, about 28.6°.'), option('The goal was too far away.', 'Distance caps the forward command at 2.0; it does not close the heading gate.'), option('The publisher had no subscribers.', 'The calculator represents the controller rule; connection discovery is a separate issue.')], answer: 0,
            hint: 'Try a heading between −20° and 20°. Distance and linear gain stay fixed in this challenge.'
          },
          {
            title: 'Slow down near the goal', task: 'Keep moving toward a goal between 0.2 and 1.0 units away. Make the forward command 0.1–0.5 units/s and the turn no faster than 1.1 rad/s.', active: ['heading', 'distance'], initial: {heading: 60, distance: 3, gain: 4},
            requirements: [requirement('distance', 0.2, 1, 'Goal is 0.2–1.0 units away'), requirement('linearSpeed', 0.1, 0.5, 'Forward command is 0.1–0.5 units/s'), requirement('angularAbs', 0, 1.1, 'Turning magnitude is at most 1.1 rad/s')],
            question: 'What makes this approach closed loop?',
            options: [option('It publishes commands repeatedly.', 'A timer also repeats commands in circle, which has no pose feedback.'), option('Every decision uses the latest received pose.', 'The next distance and bearing come from measured position and heading, so commands adapt as the turtle moves.'), option('It has a fixed goal coordinate.', 'A fixed goal alone does not supply feedback about the current state.')], answer: 1,
            hint: 'Set a small heading error, then reduce distance. With k_linear = 0.5, half a unit of distance produces 0.25 units/s.'
          },
          {
            title: 'Balance correction and command size', task: 'Set the heading-error magnitude to 15–25°. Choose a gain that leaves at most 5° after one idealized 50 ms step, while turning no faster than 4 rad/s and still moving forward.', active: ['heading', 'distance', 'gain'], initial: {heading: 25, distance: 1, gain: 4},
            requirements: [requirement('headingAbs', 15, 25, 'Starting error magnitude is 15–25°'), requirement('nextErrorAbs', 0, 5, 'Estimated next error is at most 5°'), requirement('angularAbs', 0, 4, 'Turning magnitude is at most 4 rad/s'), requirement('linearSpeed', 0.1, 2, 'Forward command stays positive')],
            question: 'Does reaching zero estimated error prove a larger gain is always better?',
            options: [option('Yes; the single calculation proves stability.', 'The calculation holds the goal bearing fixed and leaves out delays and evolving position.'), option('Yes; gain never changes the command magnitude.', 'Angular command is gain multiplied by heading error, so a larger gain asks for a larger turn rate.'), option('No; sampled dynamics, delays, and command limits still matter.', 'This snapshot exposes a correction-versus-command tradeoff. Stability requires examining the actual closed loop.')], answer: 2,
            hint: 'At 15° and gain 15, the turn is about 3.93 rad/s and the fixed-bearing estimate falls to 3.75°.'
          }
        ]
      }
    },
    {
      id: 'bags', order: 6, level: 'Intermediate',
      title: 'Record, replay, and inspect data',
      summary: 'Separate recorded commands from observations, and reason about timing and QoS before replaying a bag.',
      objective: 'Inspect the existing MCAP bags, replay only velocity commands, and explain why playback is not a guaranteed repeat of a trajectory.',
      sections: [
        {
          title: 'A bag stores messages, not a running world',
          paragraphs: [
            'The workspace already contains bags/drive, bags/drive2, and bags/replay. Their metadata lists MCAP storage and two topics: /turtle1/cmd_vel (geometry_msgs/msg/Twist) and /turtle1/pose (turtlesim/msg/Pose). Commands say what was requested; poses say what the simulator reported. Replaying a pose message does not teleport turtlesim.',
            'The drive bag spans about 147.553 seconds and contains 9,223 poses and 703 commands, 9,926 messages in total. Dividing pose count by duration gives an average near 62.5 Hz. That is a summary of this recording, not a guarantee of equal spacing or loss-free capture.'
          ]
        },
        {
          title: 'Reproduce the inputs, then compare the outputs',
          paragraphs: [
            'Start a fresh turtlesim and stop other command publishers before replaying /turtle1/cmd_vel. Select that topic explicitly. Playing both stored poses and live simulator poses onto /turtle1/pose would mix two data sources and confuse subscribers or a new recording.',
            'Reproducing the original path also depends on the starting pose and timing. Inspect the first stored pose if you need to match the start; a fresh default pose is only a convenient demonstration. Faster playback compresses the intervals between commands without increasing the velocity values inside each Twist. It therefore need not produce the same path faster.'
          ],
          codeLabel: 'Replay inputs without injecting recorded observations',
          code: 'ros2 bag play bags/drive --topics /turtle1/cmd_vel --rate 1.0'
        },
        {
          title: 'QoS determines who can communicate',
          paragraphs: [
            'Quality of service (QoS) includes reliability, durability, and history. Here, a reader is a subscription and a writer is a publisher. A reliable reader cannot match a best-effort writer; a best-effort reader can match a reliable writer, provided the other QoS policies are also compatible. Use ros2 topic info --verbose to inspect both endpoints rather than treating a visible topic name as proof that data can flow. The stored profiles in these bags list reliable and volatile, while history is recorded as unknown; do not read depth: 0 as proof of an unlimited queue.',
            'A queue can absorb a brief processing stall, but increasing depth does not fix an incompatible reliability policy or a reader that is permanently too slow. The browser exercise isolates that queue arithmetic. It is not rosbag2’s read-ahead queue or a measurement of DDS loss.',
            'ros2 bag play --clock publishes a ROS clock. A consuming node must also opt into simulated time with use_sim_time; publishing /clock does not set that parameter for every node. Keep clock configuration consistent when replaying timestamped data through time-sensitive consumers such as TF.'
          ]
        },
        {
          title: 'Read the bytes with the right message type',
          paragraphs: [
            'bags/plot_bags.py opens each bag with rosbag2_py.SequentialReader, filters /turtle1/pose, deserializes each record as turtlesim.msg.Pose, and plots the x and y fields. Run it from a scratch output directory because it writes paths.png in the current directory. Supplying a bag without poses would leave its arrays empty; check ros2 bag info before using this small script.',
            'To record the replay demonstration, start the recorder in Terminal 3 before starting playback in Terminal 2. Leave turtlesim running in Terminal 1. Use a new output folder and finish recording with Ctrl+C so rosbag2 can close it and write metadata. Compare message counts, duration, and paths. Different counts alone do not establish a bug: the three existing recordings have different lengths.'
          ],
          codeLabel: 'The reader’s essential conversion',
          code: "reader.set_filter(rosbag2_py.StorageFilter(topics=['/turtle1/pose']))\ntopic, data, stamp = reader.read_next()\npose = deserialize_message(data, Pose)"
        }
      ],
      commands: [
        {title: 'Terminal 1 · Inspect an existing bag', code: shell + 'cd ~/ros-course\nros2 bag info bags/drive', expect: 'MCAP storage, about 147.553 s, /turtle1/pose with 9,223 messages, and /turtle1/cmd_vel with 703 messages.'},
        {title: 'Terminal 1 · Start a fresh simulator', code: shell + '# Close earlier turtlesim/controllers first.\nros2 run turtlesim turtlesim_node', expect: 'A fresh turtle starts in its default pose. Keep this process running during replay.'},
        {title: 'Terminal 3 · Inspect the live pose publisher', code: shell + 'ros2 topic info /turtle1/pose --verbose', expect: 'Endpoint details include reliability and durability. The live turtlesim publisher should be present before playback begins.'},
        {title: 'Optional · Terminal 3: start recording before playback', code: shell + 'cd ~/ros-course/bags\n# Uses a new timestamped directory. Leave this process running.\nros2 bag record --topics /turtle1/pose /turtle1/cmd_vel', expect: 'The recorder prints its output directory. Leave it running while Terminal 2 replays the commands. After playback ends, press Ctrl+C here to finish the recording; inspect the printed directory with ros2 bag info.'},
        {title: 'Terminal 2 · Replay only commands', code: shell + 'cd ~/ros-course\nros2 bag play bags/drive --topics /turtle1/cmd_vel --rate 1.0', expect: 'The turtle responds to recorded velocities. No recorded Pose publisher is injected into the live /turtle1/pose topic. Keep Terminal 1 running; playback finishes on its own. If you started a recorder in Terminal 3, stop that recorder after playback.'},
        {title: 'Terminal 2 · Compare the supplied paths after playback', code: shell + 'plot_dir=$(mktemp -d /tmp/ros-bag-plots.XXXXXX)\ncd "$plot_dir"\npython3 ~/ros-course/bags/plot_bags.py \\\n  ~/ros-course/bags/drive \\\n  ~/ros-course/bags/drive2 \\\n  ~/ros-course/bags/replay\npwd', expect: 'The script prints each pose count and endpoint, then writes paths.png inside the new temporary directory shown by pwd. This leaves the supplied bags/paths.png unchanged. Stop turtlesim in Terminal 1 with Ctrl+C when finished.'}
      ],
      sourceFiles: ['bags/drive/metadata.yaml', 'bags/drive2/metadata.yaml', 'bags/replay/metadata.yaml', 'bags/plot_bags.py'],
      resources: [{title: 'ROS 2 Jazzy: recording and playing back data', url: docs + 'Tutorials/Beginner-CLI-Tools/Recording-And-Playing-Back-Data/Recording-And-Playing-Back-Data.html'}, {title: 'ROS 2 Jazzy: QoS compatibility', url: docs + 'Concepts/Intermediate/About-Quality-of-Service-Settings.html'}],
      experiment: {
        title: 'Budget a replay and a reader queue',
        intro: 'Use the drive bag’s measured duration and average pose rate to explore faster playback and a temporarily stalled reader. The first two challenges allow queue overflow: their targets concern duration and arrivals. Only the Advanced challenge requires enough capacity for zero modeled overflow.',
        lessonHref: '#concept', lessonLabel: 'Review the lesson',
        modelNote: 'The recording is real; the queue is a teaching model. It starts empty, assumes uniform arrivals at the bag’s average rate, and assumes no consumption during one stall. Bursts, middleware behavior, scheduling, and QoS compatibility are omitted. Queue overflow here is not a measured message-loss count.',
        formula: 'Playback seconds = 147.552764154 / rate. Arrivals during stall = ceil((9223 / 147.552764154) × rate × stall), where ceil rounds up to a whole message. Overflow = max(0, arrivals − depth).',
        controls: [control('rate', 'Playback rate', 0.25, 4, 0.25, 1, '×'), control('stall', 'Reader stall', 0, 2, 0.1, 0.5, 's'), control('depth', 'Reader queue capacity', 1, 200, 1, 10, 'messages')],
        metrics: [metric('duration', 'Playback duration', 's'), metric('arrivals', 'Arrivals during stall', 'messages', 0), metric('overflow', 'Model overflow', 'messages', 0)],
        plot: {x: 'rate', y: 'arrivals'},
        compute(v) {
          const arrivals = Math.ceil((9223 / 147.552764154) * v.rate * v.stall - 1e-10);
          return {duration: 147.552764154 / v.rate, arrivals, overflow: Math.max(0, arrivals - v.depth)};
        },
        levels: [
          {
            title: 'Compress the replay clock', task: 'Choose a playback rate that puts the approximately 147.553-second recording into 73–75 seconds. Overflow is allowed in this challenge; focus on the duration target.', active: ['rate'], initial: {rate: 1, stall: 0.5, depth: 10},
            requirements: [requirement('duration', 73, 75, 'Playback duration is 73–75 s')],
            question: 'What does --rate 2.0 change?',
            options: [option('It doubles linear.x inside every Twist.', 'Playback rate changes when messages are published, not their serialized velocity fields.'), option('It compresses the intervals between published messages.', 'At 2×, the nominal publication schedule takes about half as long; the recorded message values stay the same.'), option('It teleports the turtle to each recorded Pose.', 'A Pose topic is an observation stream, not turtlesim’s teleport service.')], answer: 1,
            hint: 'Divide the stored duration by the playback multiplier. Try 2×.'
          },
          {
            title: 'Reduce arrivals during a stall', task: 'Finish playback within 75 seconds while keeping arrivals during a stall at 20 messages or fewer. Adjust the replay rate and stall duration. Capacity stays at 10 slots, so a valid solution can still overflow; the next challenge adds a zero-overflow target.', active: ['rate', 'stall'], initial: {rate: 1, stall: 0.5, depth: 10},
            requirements: [requirement('duration', 0, 75, 'Playback duration is at most 75 s'), requirement('arrivals', 0, 20, 'At most 20 messages arrive during the stall')],
            question: 'Why is the average recorded rate insufficient to guarantee a queue size?',
            options: [option('Messages may arrive in bursts, even with the same average rate.', 'Real queues need margin for burstiness and scheduling. This calculator deliberately assumes uniform arrivals.'), option('A bag cannot store timestamps.', 'Bag records do include timestamps; playback uses timing information.'), option('Reliable QoS makes queues infinite.', 'Reliability is not unlimited history or processing capacity.')], answer: 0,
            hint: 'At 2× the model receives about 125 poses/s. A 0.1 s stall therefore contributes about 13 messages.'
          },
          {
            title: 'Pay for faster playback with capacity', task: 'Run at least 3× and absorb a stall of at least 0.5 s with no modeled overflow, using no more than 100 queue slots.', active: ['rate', 'stall', 'depth'], initial: {rate: 1, stall: 0.5, depth: 10},
            requirements: [requirement('rate', 3, 4, 'Playback is at least 3×'), requirement('stall', 0.5, 2, 'Stall lasts at least 0.5 s'), requirement('overflow', 0, 0, 'Modeled overflow is zero'), requirement('depth', 1, 100, 'Queue uses at most 100 slots')],
            question: 'Will this capacity fix a reliable subscriber paired with a best-effort publisher?',
            options: [option('Yes; enough slots repair every QoS mismatch.', 'History capacity cannot change reliability compatibility.'), option('Yes; recording a topic forces all future endpoints to match.', 'A recorded topic does not dictate the QoS requested by new subscribers.'), option('No; the reliability policies must also be compatible.', 'A reliable reader requests a guarantee a best-effort writer does not offer. Inspect both endpoints.')], answer: 2,
            hint: 'At 3× over 0.5 s, the uniform-arrival model needs 94 slots. Faster replay leaves less headroom under the 100-slot budget.'
          }
        ]
      }
    },
    {
      id: 'transforms', order: 7, level: 'Intermediate',
      title: 'Follow a frame with TF2',
      summary: 'Translate “where is the target?” into the follower’s coordinates, then steer using that answer.',
      objective: 'Read a TF tree, distinguish target and source frames, and follow a static offset attached to a moving turtle.',
      sections: [
        {
          title: 'A position needs a frame',
          paragraphs: [
            'turtle_tf.py subscribes to one turtle’s Pose and broadcasts world → turtle1 or world → turtle2. Translation is the turtle’s x and y in world. Its planar angle becomes a quaternion with z = sin(theta/2) and w = cos(theta/2). The message is stamped with the broadcaster’s current ROS time.',
            'The follow launch runs this same executable twice with different turtle parameters and node names. It also attaches a fixed frame named tail one unit behind turtle1. “Fixed” means tail’s relationship to turtle1 never changes; tail still moves through world whenever turtle1 moves or rotates.'
          ],
          codeLabel: 'The tree created by follow.launch.py',
          code: 'world\n├── turtle1\n│   └── tail  (translation: −1, 0, 0 in turtle1)\n└── turtle2'
        },
        {
          title: 'Ask from the follower’s point of view',
          paragraphs: [
            'The follower calls lookup_transform("turtle2", target, Time()). The first argument is the target coordinate frame in which the answer should be expressed; the second names the source frame being located. With target = "turtle1", the returned translation answers “where is turtle1, expressed in turtle2?” Time() asks for the latest available transform through the connected tree.',
            'In turtle2 coordinates, positive x is ahead and positive y is left. The controller therefore needs no world-heading subtraction: atan2(y, x) directly gives the steering error. Beyond distance 0.1 it commands angular.z = 4 × atan2(y, x) and linear.x = min(1.5 × distance, 3). Unlike go_to_goal, this follower does not gate forward motion on heading error.'
          ],
          codeLabel: 'The frame lookup in follower.py',
          code: "t = self.buffer.lookup_transform('turtle2', target, Time())\nx = t.transform.translation.x\ny = t.transform.translation.y\ndistance = math.hypot(x, y)"
        },
        {
          title: 'Follow an offset without rewriting the controller',
          paragraphs: [
            'follow.launch.py starts turtlesim, goto_server, both broadcasters, the tail transform, and follower. follower requests the /spawn service to create turtle2 at (2, 2). Running the launch with target:=tail changes only the frame to chase. The waypoints executable sends goals to goto_server to move turtle1 while turtle2 follows. You can use this ready-made client here; lesson 9 explains its action requests.',
            'You can also change /follower’s target parameter while running; the timer reads it on each iteration. This is why a useful frame tree reduces controller complexity: the same lookup composes the moving world transforms and the static tail offset.'
          ]
        },
        {
          title: 'Treat missing transforms as information',
          paragraphs: [
            'The follower catches TransformException and logs a throttled Waiting message. A brief warning at startup is normal while turtle2 spawns and the buffer fills. Persistent warnings require checking frame names, broadcasters, /turtle2/pose, and timestamps—not increasing control gains.',
            'Use one follow launch at a time. Another turtlesim or another publisher for the same child frame can make the graph ambiguous. An old broadcaster using wall time and a listener using simulated time can also make a connected-looking tree unusable at the requested time. Inspect the frame direction with tf2_echo before interpreting its numbers. When finished, stop the waypoint client if it is still running, then stop the launch with Ctrl+C.'
          ]
        }
      ],
      commands: [
        {title: 'Terminal 1 · Launch the complete follow system', code: shell + '# Stop previous turtlesim launches first.\nros2 launch turtle_play follow.launch.py target:=tail', expect: 'Two turtles appear. turtle2 pursues the frame one unit behind turtle1; brief startup transform warnings may precede motion. Leave the launch running during the remaining steps.'},
        {title: 'Terminal 2 · Inspect the relative transform', code: shell + 'ros2 run tf2_ros tf2_echo turtle2 tail', expect: 'Repeated translation and rotation values express tail in turtle2 coordinates. Press Ctrl+C to stop the inspection.'},
        {title: 'Terminal 2 · Make turtle1 visit its waypoints', code: shell + 'ros2 run turtle_play waypoints', expect: 'After stopping tf2_echo with Ctrl+C, run this client in the same terminal. It sends successive goals to the server already started by the launch; turtle2 follows the moving tail frame. Let the client run while you inspect the system in Terminal 3.'},
        {title: 'Terminal 3 · Change the frame being chased', code: shell + 'ros2 param get /follower target\nros2 param set /follower target turtle1\nros2 topic info /tf --verbose', expect: 'The target changes from tail to turtle1 without restarting follower. /tf has the dynamic turtle broadcasters; the fixed tail relationship is on /tf_static.'}
      ],
      sourceFiles: ['ros2_ws/src/turtle_play/turtle_play/turtle_tf.py', 'ros2_ws/src/turtle_play/turtle_play/follower.py', 'ros2_ws/src/turtle_play/launch/follow.launch.py'],
      resources: [{title: 'ROS 2 Jazzy: introducing TF2', url: docs + 'Tutorials/Intermediate/Tf2/Introduction-To-Tf2.html'}, {title: 'ROS 2 Jazzy: writing a Python TF2 listener', url: docs + 'Tutorials/Intermediate/Tf2/Writing-A-Tf2-Listener-Py.html'}],
      experiment: {
        title: 'See the target in the follower frame',
        intro: 'The follower stays at world (2, 2). World Δx moves turtle1 horizontally to (2 + world Δx, 3); turtle1 always faces +90°. Turn the follower and set the target’s offset along turtle1’s own x axis. Offset 0 places the target at turtle1; offset −1 places it at tail, one unit behind.',
        lessonHref: '#concept', lessonLabel: 'Review the lesson',
        modelNote: 'This is exact planar coordinate arithmetic for a single snapshot. It omits timestamps, interpolation, discovery, and motion. “World Δx” positions turtle1 relative to the follower; the tail offset rotates with turtle1, whose heading is fixed at +90° here.',
        formula: 'Convert the follower heading to radians: θ = heading × π/180. World Δy = 1 + tail offset; target x in the follower frame = cos(θ)Δx + sin(θ)Δy; target y in the follower frame = −sin(θ)Δx + cos(θ)Δy. Positive x is ahead; positive y is left.',
        controls: [control('heading', 'Follower world heading', -180, 180, 15, 0, '°'), control('worldDx', 'World Δx to turtle1', -4, 4, 0.25, 2, 'units'), control('offset', 'Offset along turtle1 x', -2, 0, 0.25, 0, 'units')],
        metrics: [metric('localX', 'Target ahead', 'units'), metric('localY', 'Target to the left', 'units'), metric('bearing', 'Follower steering error', '°')],
        plot: {x: 'heading', y: 'localY'},
        compute(v) {
          const angle = v.heading * Math.PI / 180;
          const dy = 1 + v.offset;
          const localX = Math.cos(angle) * v.worldDx + Math.sin(angle) * dy;
          const localY = -Math.sin(angle) * v.worldDx + Math.cos(angle) * dy;
          return {localX, localY, bearing: Math.atan2(localY, localX) * 180 / Math.PI, distance: Math.hypot(localX, localY)};
        },
        levels: [
          {
            title: 'Rotate the observer', task: 'Rotate the follower so that the unchanged target appears 1 unit ahead and 2 units to its right.', active: ['heading'], initial: {heading: 0, worldDx: 2, offset: 0},
            requirements: [requirement('localX', 0.99, 1.01, 'Target is 1 unit ahead'), requirement('localY', -2.01, -1.99, 'Target is 2 units to the right')],
            question: 'Why did the relative coordinates change while the world positions stayed fixed?',
            options: [option('TF moved the target to a different world point.', 'A coordinate conversion describes the same point in another basis; it does not move the point.'), option('Quaternion conversion changed the distance.', 'A rigid rotation preserves distance.'), option('The follower’s coordinate axes rotated.', 'Expressing the same displacement in rotated axes changes its x and y components, while preserving its length.')], answer: 2,
            hint: 'At +90°, the follower faces world +y. World +x is then on its right.'
          },
          {
            title: 'Find a target straight ahead', task: 'Set the follower heading to +90°. Move turtle1 horizontally with World Δx until it appears exactly 1 unit ahead with no left/right error.', active: ['heading', 'worldDx'], initial: {heading: 0, worldDx: 2, offset: 0},
            requirements: [requirement('heading', 90, 90, 'Follower faces +90° in world'), requirement('localX', 0.99, 1.01, 'Target is 1 unit ahead'), requirement('localY', -0.01, 0.01, 'Left/right error is zero')],
            question: 'Which lookup expresses turtle1 in turtle2 coordinates?',
            options: [option('lookup_transform("turtle2", "turtle1", Time())', 'The first argument names the coordinate frame for the answer; the second names the frame being located.'), option('lookup_transform("turtle1", "turtle2", Time())', 'This reverses the requested relationship and expresses turtle2 in turtle1 coordinates.'), option('lookup_transform("world", "turtle1", Time())', 'That gives a world-frame answer, so it does not directly provide the follower’s steering error.')], answer: 0,
            hint: 'At +90°, the local left/right component is the negative of world Δx. Set world Δx to zero.'
          },
          {
            title: 'Compose a moving frame and a fixed offset', task: 'Attach tail exactly 1 unit behind turtle1. Move turtle1 with World Δx so it is 1 world unit to the right of the fixed follower, then turn the follower until tail is 1 unit straight ahead.', active: ['heading', 'worldDx', 'offset'], initial: {heading: 90, worldDx: 2, offset: 0},
            requirements: [requirement('offset', -1, -1, 'Tail offset is −1 unit'), requirement('worldDx', 1, 1, 'turtle1 is 1 world unit to the right'), requirement('localX', 0.99, 1.01, 'Tail is 1 unit ahead'), requirement('localY', -0.01, 0.01, 'Tail has no left/right error')],
            question: 'Does publishing turtle1 → tail on /tf_static mean tail is stationary in world?',
            options: [option('Yes; every static frame is fixed in world.', 'Static refers to the relationship with the parent, not with every ancestor.'), option('No; tail moves with turtle1 while their relative transform stays fixed.', 'TF composes the moving world → turtle1 transform with the fixed turtle1 → tail transform.'), option('Only if follower uses Time() instead of a timestamp.', 'The parent-child relationship determines whether it moves in world; query time does not change that fact.')], answer: 1,
            hint: 'turtle1 faces +90°, so a −1 offset removes the 1-unit world-y displacement. The remaining displacement points along world +x.'
          }
        ]
      }
    },
    {
      id: 'description', order: 8, level: 'Intermediate',
      title: 'Describe and display a wheeled robot',
      summary: 'Connect URDF links and joints to live joint states, transforms, and RViz.',
      objective: 'Trace what makes the robot visible and moving, and calculate wheel speeds from the dimensions in the local URDF.',
      sections: [
        {
          title: 'Links describe parts; joints connect frames',
          paragraphs: [
            'my_robot.urdf describes a 0.40 × 0.28 × 0.10 m body, two wheels of radius 0.08 m, a laser, and a caster. The base_link frame sits on the floor between the wheels. The body’s visual origin is 0.11 m above that frame, so the link frame and the center of its visible box are deliberately different.',
            'The wheel joints are continuous: their angles can turn without a finite upper or lower bound. Their origins sit at y = ±0.17 m, giving a wheel separation of 0.34 m. The joint origin rotates each cylindrical wheel onto its side. laser_joint and caster_joint are fixed. Visual geometry draws the robot; collision and inertial elements serve a physics engine when one is running.'
          ],
          codeLabel: 'A wheel joint from my_robot.urdf',
          code: '<joint name="left_wheel_joint" type="continuous">\n  <parent link="base_link"/>\n  <child link="left_wheel"/>\n  <origin xyz="0 0.17 0.08" rpy="-1.5708 0 0"/>\n  <axis xyz="0 0 1"/>\n</joint>'
        },
        {
          title: 'Three programs make the display work',
          paragraphs: [
            'display.launch.py reads the installed URDF into robot_description, starts robot_state_publisher, starts fake_base by default, and opens RViz with the saved robot.rviz configuration. robot_state_publisher uses the description and /joint_states to publish link transforms. fake_base supplies wheel angles and the separate odom → base_link transform.',
            'RViz’s fixed frame is odom. It draws the robot using the description and the connected TF tree; RViz is not the program that moves it. Launching with base:=false removes fake_base. Then another source must supply the base transform and wheel states, or you must deliberately change the display setup for a static inspection.'
          ]
        },
        {
          title: 'Translate body motion into wheel motion',
          paragraphs: [
            'fake_base subscribes to /cmd_vel and updates at 30 Hz. It integrates the requested body velocity, updates left and right wheel angles, publishes JointState with the exact URDF joint names, and broadcasts odom → base_link. If no command arrives for more than one second, it clears its stored Twist.',
            'Let v be forward speed in m/s and ω be yaw rate in rad/s. For radius r and separation b in metres, the left wheel rate is (v − ωb/2)/r and the right is (v + ωb/2)/r, both in rad/s. Positive yaw turns the body left: the outside right wheel travels farther and turns faster. The constants in fake_base.py must match the URDF: r = 0.08 m and b = 0.34 m. The browser sliders explore hypothetical geometry; they do not edit either file.'
          ],
          codeLabel: 'Wheel increments in fake_base.py',
          code: 'self.left += (v - w * WHEEL_SEPARATION / 2) / WHEEL_RADIUS * PERIOD\nself.right += (v + w * WHEEL_SEPARATION / 2) / WHEEL_RADIUS * PERIOD'
        },
        {
          title: 'A moving picture is not a physics test',
          paragraphs: [
            'fake_base is kinematic: it assumes commanded motion happens. It does not solve wheel slip, motor torque, contact, gravity, or obstacle collisions. The Gazebo tags in the same URDF are used by the simulation launch, not by this RViz-only display. Use this lesson to check geometry, names, frame connectivity, and command conventions.',
            'If the robot disappears, inspect the Fixed Frame and the odom → base_link transform. If the body moves but wheels do not, inspect /joint_states and its joint names. If the command stops taking effect, keep publishing rather than sending one message and waiting: the local fake base has a one-second timeout. After URDF or launch-file changes, rebuild the package and restart the launch so it reads the new description.'
          ]
        }
      ],
      commands: [
        {title: 'Terminal 1 · Display the local robot', code: shell + 'ros2 launch my_robot display.launch.py', expect: 'RViz opens with a blue body, two dark wheels, a red laser, and TF axes. The fixed frame is odom; fake_base is running. Leave this launch open while using Terminals 2 and 3. This display uses kinematics, with no physics engine running.'},
        {title: 'Terminal 2 · Publish a gentle turning command continuously', code: shell + 'ros2 topic pub --rate 10 /cmd_vel geometry_msgs/msg/Twist \\\n  "{linear: {x: 0.2}, angular: {z: 0.5}}"', expect: 'The displayed body curves left. For the local geometry, wheel rates are about 1.44 rad/s left and 3.56 rad/s right. Leave this publisher running during the Terminal 3 inspection. Ctrl+C stops publishing; fake_base clears the command after about one second.'},
        {title: 'Terminal 3 · Inspect the wheel states and base transform', code: shell + 'ros2 topic echo /joint_states --once\nros2 run tf2_ros tf2_echo odom base_link', expect: 'JointState names are left_wheel_joint and right_wheel_joint, with angles in radians. The base transform changes while the velocity publisher is active. tf2_echo runs continuously; press Ctrl+C here when finished, then stop the publisher in Terminal 2 and the launch in Terminal 1.'},
        {title: 'Terminal 1 · Rebuild after stopping the display launch', code: shell + '# Stop the old display launch with Ctrl+C before running this block.\ncd ~/ros-course/ros2_ws\ncolcon build --symlink-install --packages-select my_robot\nsource install/setup.bash\nros2 launch my_robot display.launch.py', expect: 'After editing the URDF or launch file, rebuild and restart so robot_state_publisher receives the current installed description. A running node does not automatically reload the edited file.'}
      ],
      sourceFiles: ['ros2_ws/src/my_robot/urdf/my_robot.urdf', 'ros2_ws/src/my_robot/launch/display.launch.py', 'ros2_ws/src/my_robot/my_robot/fake_base.py', 'ros2_ws/src/my_robot/rviz/robot.rviz'],
      resources: [{title: 'ROS 2 Jazzy: building a visual robot model', url: docs + 'Tutorials/Intermediate/URDF/Building-a-Visual-Robot-Model-with-URDF-from-Scratch.html'}, {title: 'robot_state_publisher documentation', url: docs + 'p/robot_state_publisher/'}],
      experiment: {
        title: 'Turn a body command into two wheel rates',
        intro: 'Start with this robot’s 0.08 m wheels and 0.34 m wheel separation. Compare straight motion, turning, and a hypothetical smaller wheel. The arrows show wheel direction; compare the two rates to see why the outside wheel travels farther in a turn. This is a kinematic calculation, not a physics simulation.',
        lessonHref: '#concept', lessonLabel: 'Review the lesson',
        modelNote: 'These are ideal no-slip differential-drive equations, as used by fake_base. The separation stays at the URDF’s 0.34 m. Radius changes are hypothetical and do not edit the robot files. The 10 rad/s challenge budget is a teaching constraint, not a measured motor limit.',
        formula: 'For forward speed v in m/s, yaw rate ω in rad/s, and radius r in metres: left wheel rate = (v − 0.17ω) / r; right wheel rate = (v + 0.17ω) / r, both in rad/s. Body travel per 30 Hz update = 1000 × v / 30 mm.',
        controls: [control('speed', 'Forward speed', 0, 1, 0.05, 0.2, 'm/s'), control('yaw', 'Turn rate', -2, 2, 0.1, 0, 'rad/s'), control('radius', 'Wheel radius', 0.04, 0.16, 0.01, 0.08, 'm')],
        metrics: [metric('left', 'Left wheel rate', 'rad/s'), metric('right', 'Right wheel rate', 'rad/s'), metric('travelMm', 'Travel per update', 'mm')],
        plot: {x: 'speed', y: 'right'},
        compute(v) {
          const left = (v.speed - 0.17 * v.yaw) / v.radius;
          const right = (v.speed + 0.17 * v.yaw) / v.radius;
          return {left, right, travelMm: 1000 * v.speed / 30, maximumRate: Math.max(Math.abs(left), Math.abs(right)), difference: right - left};
        },
        levels: [
          {
            title: 'Match two wheels for straight travel', task: 'Choose a forward speed that makes both 0.08 m wheels turn at 5 rad/s.', active: ['speed'], initial: {speed: 0.2, yaw: 0, radius: 0.08},
            requirements: [requirement('left', 4.99, 5.01, 'Left wheel rate is 5 rad/s'), requirement('right', 4.99, 5.01, 'Right wheel rate is 5 rad/s')],
            question: 'Why do equal wheel rates produce straight motion in this model?',
            options: [option('Both wheels cover the same distance, so there is no yaw contribution.', 'With equal radii, equal wheel rates make the difference term zero and the body translates forward.'), option('The fixed laser joint prevents turning.', 'The laser’s fixed joint says only how the sensor is attached to the body.'), option('RViz applies a straight-line constraint.', 'The kinematic equations determine motion; RViz only displays the transforms.')], answer: 0,
            hint: 'For zero yaw, wheel rate = speed / radius. Multiply 5 rad/s by 0.08 m.'
          },
          {
            title: 'Make a left turn without reversing a wheel', task: 'Create at least a 4 rad/s difference between right and left wheels. Keep both wheel rates nonnegative and at or below 5 rad/s.', active: ['speed', 'yaw'], initial: {speed: 0.2, yaw: 0, radius: 0.08},
            requirements: [requirement('difference', 4, 10, 'Right wheel is at least 4 rad/s faster'), requirement('left', 0, 5, 'Left wheel rate stays between 0 and 5 rad/s'), requirement('right', 0, 5, 'Right wheel rate stays between 0 and 5 rad/s')],
            question: 'For a positive angular.z command, which wheel travels farther?',
            options: [option('The left wheel, because it is on the inside of the left turn.', 'The inside wheel travels a shorter path.'), option('The right wheel, because it is on the outside of the left turn.', 'The positive yaw term is added to the right wheel and subtracted from the left.'), option('Both must always travel equally far.', 'Equal wheel travel would remove the differential steering effect.')], answer: 1,
            hint: 'Try 0.2 m/s and +1.0 rad/s. The left wheel is about 0.38 rad/s and the right about 4.63 rad/s.'
          },
          {
            title: 'Fit a smaller wheel within a rate budget', task: 'Use 0.04 m wheels, drive at least 0.3 m/s, and turn left at least 0.5 rad/s while keeping both wheel-rate magnitudes within 10 rad/s.', active: ['speed', 'yaw', 'radius'], initial: {speed: 0.5, yaw: 1, radius: 0.08},
            requirements: [requirement('radius', 0.04, 0.04, 'Hypothetical radius is 0.04 m'), requirement('speed', 0.3, 1, 'Forward speed is at least 0.3 m/s'), requirement('yaw', 0.5, 2, 'Left turn rate is at least 0.5 rad/s'), requirement('maximumRate', 0, 10, 'Both wheel-rate magnitudes are at most 10 rad/s')],
            question: 'What else must change if you actually change the wheel radius in the URDF?',
            options: [option('Only the RViz camera distance.', 'Camera settings do not change the conversion from wheel rotation to body motion.'), option('Nothing; fake_base reads the radius from the URDF automatically.', 'This local implementation has explicit WHEEL_RADIUS and WHEEL_SEPARATION constants.'), option('The corresponding kinematic constants and simulation configuration must agree.', 'The geometry, fake_base constants, and any drive plugin must describe the same robot; otherwise the displayed or simulated motion disagrees.')], answer: 2,
            hint: 'At 0.3 m/s, +0.5 rad/s, and radius 0.04 m, the outside wheel needs 9.625 rad/s. Raising speed or turn rate uses the remaining budget.'
          }
        ]
      }
    }
  );
})();
