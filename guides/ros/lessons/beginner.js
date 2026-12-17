(() => {
  "use strict";
  const control = (key, label, min, max, step, value, unit = "") => ({key, label, min, max, step, value, unit});
  const metric = (key, label, unit = "", digits = 0) => ({key, label, unit, digits});
  const option = (text, explanation) => ({text, explanation});
  const range = (key, min, max, label) => ({key, min, max, label});
  const source = "source ~/ros-course/ros_env.sh";

  (globalThis.ROS_GUIDE_LESSONS ||= []).push({
    id: "environment", order: 1, level: "Beginner", title: "Prepare a ROS terminal",
    summary: "Use the right Python, source the Jazzy underlay and your workspace overlay, and understand ROS domain IDs.",
    objective: "Make hello_ros discoverable in a fresh terminal and explain why two otherwise identical terminals might not see the same ROS graph.",
    sections: [
      {title: "Meet the ROS graph", paragraphs: [
        "ROS 2 is a collection of libraries and tools for connecting robot software. A node is a participant that does a job, such as publishing a greeting or controlling motion. Nodes exchange typed messages. A topic is a named stream of those messages; the graph is the collection of nodes and their connections.",
        "A package groups related code, configuration, and dependency declarations. A workspace holds packages and their build results. Here, ros2_ws/src contains your package source, build contains intermediate output, and install contains the registered programs and setup files. This course uses the Jazzy distribution of ROS 2 on Ubuntu 24.04.",
        "You will use a Bash terminal and small Python examples. Run commands one line at a time; a line beginning with # is a comment. Some commands keep running to receive messages. Leave those terminals open, use another terminal for the next process, and press Ctrl+C when the lesson tells you to stop."
      ]},
      {title: "A workspace starts with its shell", paragraphs: [
        "ROS commands depend on environment variables in the terminal that runs them. Sourcing a setup file changes that terminal; executing the file as a separate process does not prepare the parent shell. Open a terminal and source this workspace’s ros_env.sh before running any lesson command.",
        "The script puts /usr/bin and /bin first on PATH and asks pyenv to use the system Python. It also deactivates Conda environments when the Conda shell function is available. The Jazzy packages for Ubuntu 24.04 use Python 3.12. The checks below should print Python 3.12, the system interpreter path, and the location of rclpy, the ROS Python library. If importing rclpy fails, check which Python your shell is running."
      ], code: source + "\npython3 --version\npython3 -c 'import sys, rclpy; print(sys.executable); print(rclpy.__file__)'", codeLabel: "In every new terminal"},
      {title: "Underlay first, overlay second", paragraphs: [
        "The script first sources /opt/ros/jazzy/setup.bash, the installed ROS underlay. If ros2_ws/install/setup.bash exists, it then sources that workspace overlay, where your own packages are registered. Editing a file under src does not by itself register a new executable or install a launch file.",
        "The first-time workspace setup already builds hello_ros. The commands below show how to rebuild just this package and source the result in the same terminal. Wait for a successful build before continuing. The --symlink-install option makes ordinary Python source edits available without copying them on every build. Rebuild after changing setup.py entry points, adding launch files, or changing compiled code."
      ], code: source + "\ncd ~/ros-course/ros2_ws\ncolcon build --symlink-install --packages-select hello_ros\nsource install/setup.bash\nros2 pkg executables hello_ros", codeLabel: "Build and inspect the package"},
      {title: "A domain separates discovery", paragraphs: [
        "ros_env.sh sets ROS_DOMAIN_ID to 42 if the variable is unset or empty. It preserves an existing nonempty value. Two terminals using different domain IDs will not discover each other’s ROS nodes through normal DDS discovery, the mechanism that finds other participants, even on the same computer.",
        "Use the same domain for the talker, listener, launch process, and inspection commands. A change to this shell’s domain affects programs you start afterward; stop and restart existing nodes to move them to another domain. Matching domains are necessary here, but message types, network settings, and quality-of-service (QoS) delivery policies must also be compatible.",
        "The CLI daemon is a background helper used by inspection commands. Stop it after correcting the environment, then rerun the inspection. An empty ros2 node list is normal at this point if you have not started any nodes."
      ], code: source + "\nexport ROS_DOMAIN_ID=42\nprintf 'ROS distro: %s; domain: %s\\n' \"$ROS_DISTRO\" \"$ROS_DOMAIN_ID\"\nros2 daemon stop\nros2 node list", codeLabel: "Align this terminal before starting nodes"},
      {title: "Read the registration path", paragraphs: [
        "hello_ros/setup.py registers talker, listener, and shouter as console scripts: names you can launch from a terminal. package.xml declares runtime dependencies, and the resource marker puts the package in the ament index, ROS’s registry of installed packages. ros2 run uses this registration; it does not search every Python file in src.",
        "If ros2 pkg executables hello_ros cannot find the package, check that the build succeeded and source the overlay. If it finds the package but an executable is missing, inspect the entry_points list in setup.py and rebuild."
      ]}
    ],
    commands: [
      {title: "Build this package if needed", code: source + "\ncd ~/ros-course/ros2_ws\ncolcon build --symlink-install --packages-select hello_ros\nsource install/setup.bash", expect: "A successful hello_ros build. If the first-time setup already built it, you can go straight to verification."},
      {title: "Prepare and verify in a new terminal", code: source + "\npython3 --version\nros2 pkg executables hello_ros", expect: "Python 3.12 and the talker, listener, and shouter executables. If hello_ros is absent, confirm that the build succeeded and source the environment again."}
    ],
    sourceFiles: ["ros_env.sh", "README.md", "ros2_ws/src/hello_ros/setup.py", "ros2_ws/src/hello_ros/package.xml"],
    resources: [{title: "Jazzy: configure the ROS environment", url: "https://docs.ros.org/en/jazzy/Tutorials/Beginner-CLI-Tools/Configuring-ROS2-Environment.html"}, {title: "Jazzy: creating a workspace", url: "https://docs.ros.org/en/jazzy/Tutorials/Beginner-Client-Libraries/Creating-A-Workspace/Creating-A-Workspace.html"}],
    experiment: {
      title: "Which nodes can meet?", intro: "Assign a domain to three terminals. See which subscriptions can discover the talker in this simplified graph.", lessonHref: "#concept", lessonLabel: "Review the lesson",
      modelNote: "This model checks domain equality only. It assumes the same topic name, String message type, compatible QoS, and working discovery. A 1 means the domain permits the connection; it does not certify a real network connection.",
      formula: "For each subscription: connection = 1 when its domain equals the talker’s domain, otherwise 0. Allowed subscriptions = listener connection + shouter connection.",
      controls: [control("listener", "Listener domain", 0, 100, 1, 0), control("talker", "Talker domain", 0, 100, 1, 42), control("shouter", "Shouter domain", 0, 100, 1, 7)],
      metrics: [metric("listenerConnection", "Listener connection (0 or 1)"), metric("shouterConnection", "Shouter connection (0 or 1)"), metric("connections", "Allowed subscriptions")],
      plot: {x: "listener", y: "listenerConnection", discrete: true},
      compute: v => ({listenerConnection: Number(v.listener === v.talker), shouterConnection: Number(v.shouter === v.talker), connections: Number(v.listener === v.talker) + Number(v.shouter === v.talker)}),
      levels: [
        {title: "Make the first connection", task: "The talker uses the workspace default, 42. Change the listener’s domain so it can receive chatter.", active: ["listener"], initial: {listener: 0, talker: 42, shouter: 7}, requirements: [range("listenerConnection", 1, 1, "Allow the listener to discover the talker")], question: "Why does choosing domain 42 help?", options: [option("It puts both terminals in the same discovery domain.", "Matching domain IDs allows discovery, assuming the remaining communication settings are compatible."), option("It changes the message type to String.", "A domain ID does not alter the topic’s declared message type."), option("It installs hello_ros in the listener terminal.", "Package installation and domain discovery are separate steps.")], answer: 0, hint: "Match the listener’s domain to the talker’s displayed domain."},
        {title: "Join the processing chain", task: "The shouter is already in domain 42. Bring both the talker and listener into that domain so both subscriptions are allowed.", active: ["listener", "talker"], initial: {listener: 8, talker: 8, shouter: 42}, requirements: [range("connections", 2, 2, "Allow both listener and shouter subscriptions")], question: "What does sourcing ros_env.sh do when ROS_DOMAIN_ID is already 8?", options: [option("It always changes the domain to 42.", "The script uses a default only when ROS_DOMAIN_ID is unset or empty."), option("It preserves 8.", "The expression ${ROS_DOMAIN_ID:-42} preserves the existing nonempty value."), option("It merges domains 8 and 42.", "Domain IDs are not automatically merged by sourcing a setup file.")], answer: 1, hint: "The shouter is fixed at 42 for this challenge. Both other terminals must match it."},
        {title: "Separate two experiments", task: "Move the talker and listener into a shared domain of at least 70. Keep the shouter in a different domain so it stays isolated.", active: ["listener", "talker", "shouter"], initial: {listener: 42, talker: 42, shouter: 42}, requirements: [range("talker", 70, 100, "Choose a talker domain of at least 70"), range("listenerConnection", 1, 1, "Keep the listener connected"), range("shouterConnection", 0, 0, "Isolate the shouter")], question: "If domains match but no messages arrive, what should you check next?", options: [option("Raise the domain ID until discovery is faster.", "The numeric size of a valid domain ID does not set message speed."), option("Assume the subscriber callback is working.", "Matching domains alone does not test callback execution."), option("Topic name, message type, QoS, and discovery/network settings.", "These are separate requirements; the domain-only model deliberately leaves them out.")], answer: 2, hint: "Try a shared domain such as 84 for the talker and listener, while leaving the shouter in 42."}
      ]
    }
  }, {
    id: "topics", order: 2, level: "Beginner", title: "Connect nodes with topics",
    summary: "Follow a greeting through talker, listener, and shouter, then inspect the live communication graph.",
    objective: "Run a publisher and subscriber in separate terminals, inspect their interfaces, and reason about callback throughput.",
    sections: [
      {title: "One process, one job", paragraphs: [
        "The talker node creates a std_msgs/msg/String publisher on the relative name chatter. With no namespace, this resolves to /chatter. A timer publishes hello 0, hello 1, and so on. The listener creates a subscription to the same topic and logs each message in on_msg.",
        "The executable name is what ros2 run starts; the node name is what appears in the ROS graph. Both are talker here, but they need not be identical. Start one talker in terminal 1 and leave it running. Expect Published: \"hello 0\", then increasing numbers at about two messages per second."
      ], code: source + "\nros2 run hello_ros talker", codeLabel: "Terminal 1: start the publisher"},
      {title: "Listen from another terminal", paragraphs: [
        "Open terminal 2 while the talker continues running in terminal 1. Source the same environment, then start the listener. You should see Heard: \"hello N\" for each received greeting. N may already be greater than zero because the talker started first.",
        "If no greetings appear, check that the talker is still running and that both terminals use the same ROS_DOMAIN_ID. Leave both processes running for the following inspection steps."
      ], code: source + "\nros2 run hello_ros listener", codeLabel: "Terminal 2: start the subscriber"},
      {title: "Inspect the interface before using it", paragraphs: [
        "A topic is a named stream with a declared message type. ros2 topic list -t shows both, ros2 interface show reveals the fields, and ros2 topic echo adds an inspection subscriber. A topic can have multiple publishers and subscribers.",
        "The listener starts with whichever message arrives after discovery; it does not replay all earlier greetings. ros2 topic hz estimates the arrival rate observed by its own subscription, so a short or busy run can differ from the requested timer rate."
      ], code: source + "\nros2 node list\nros2 topic list -t\nros2 interface show std_msgs/msg/String\nros2 topic info /chatter --verbose\nros2 topic echo /chatter", codeLabel: "Terminal 3: inspect; Ctrl+C stops echo"},
      {title: "Compose a processing chain", paragraphs: [
        "Shouter subscribes to chatter, uppercases the text, appends its suffix parameter, and publishes on shout. Its default output for hello 0 is HELLO 0!. It reads suffix inside every message callback, so a valid parameter update affects the next message.",
        "Press Ctrl+C in terminal 3 to stop topic echo, then start the shouter there. Keep the talker and original listener running. The shouter logs the incoming and transformed text."
      ], code: source + "\nros2 run hello_ros shouter", codeLabel: "Terminal 3: start the shouter after stopping echo"},
      {title: "Reuse a node on a different topic", paragraphs: [
        "Open terminal 4 for a second listener. Rename this instance to shout_listener and remap its chatter subscription to shout. The -r options change the node name and topic name when this process starts; no second copy of listener.py is needed.",
        "The original listener in terminal 2 still hears hello N. The new listener in terminal 4 hears HELLO N!. Stop all four processes with Ctrl+C in their respective terminals when you finish, before launching the next lesson’s graph."
      ], code: source + "\nros2 run hello_ros listener --ros-args -r __node:=shout_listener -r chatter:=shout", codeLabel: "Terminal 4: listen to the transformed messages"},
      {title: "Rate and queue depth solve different problems", paragraphs: [
        "The publisher and subscriptions in these nodes use a depth of 10. This configures how many recent messages can be kept in a queue; it does not make callbacks faster. A callback is the function ROS calls when an event occurs, such as a message arriving. Long callback work can delay later callbacks in these nodes.",
        "The browser lab uses a hypothetical processing time. A 50 ms callback has capacity for 1000 / 50 = 20 messages per second. A 10 Hz publisher sends ten messages per second, using 50% of that capacity. Above 100% offered load, work arrives faster than it can be processed.",
        "Over a burst, the model subtracts the completed-message budget from the offered-message count. Up to ten pending messages fit its queue budget; any excess appears as Beyond depth 10. Actual DDS delivery also depends on QoS, buffering, and scheduling, so this excess is not a prediction of measured ROS packet loss."
      ]}
    ],
    commands: [
      {title: "Talker — terminal 1", code: source + "\nros2 run hello_ros talker", expect: "Published: \"hello 0\", then increasing counts at about 2 Hz by default."},
      {title: "Listener — terminal 2", code: source + "\nros2 run hello_ros listener", expect: "Heard: \"hello N\" for each received greeting. N may already be greater than zero."},
      {title: "Inspect arrivals — terminal 3", code: source + "\nros2 topic hz /chatter", expect: "An observed rate near 2 Hz after several messages; press Ctrl+C to stop the monitor."},
      {title: "Publish one message by hand — terminal 3 after stopping hz", code: source + "\nros2 topic pub --once /chatter std_msgs/msg/String '{data: hi}'", expect: "Press Ctrl+C to stop the previous hz monitor first. An active listener receives hi. The talker can continue publishing its own greetings."}
    ],
    sourceFiles: ["ros2_ws/src/hello_ros/hello_ros/talker.py", "ros2_ws/src/hello_ros/hello_ros/listener.py", "ros2_ws/src/hello_ros/hello_ros/shouter.py"],
    resources: [{title: "Jazzy: understanding topics", url: "https://docs.ros.org/en/jazzy/Tutorials/Beginner-CLI-Tools/Understanding-ROS2-Topics/Understanding-ROS2-Topics.html"}, {title: "Jazzy: QoS concepts", url: "https://docs.ros.org/en/jazzy/Concepts/Intermediate/About-Quality-of-Service-Settings.html"}],
    experiment: {
      title: "Can the subscriber keep up?", intro: "Budget a depth-10 queue while varying the publisher rate, hypothetical callback duration, and burst length.", lessonHref: "#concept", lessonLabel: "Review the lesson",
      modelNote: "A coarse first-in, first-out queue budget, not a DDS simulation. One callback runs at a time and arrivals are uniform. Capacity is measured in messages/s; floor(capacity × duration in seconds) is the completed-message budget. floor rounds down to a whole message. The real listener only logs messages; these hypothetical callback durations are not measurements.",
      formula: "capacity (messages/s) = 1000 / callback milliseconds; offered load (%) = 100 × rate / capacity; pending = max(0, floor(rate × duration) − floor(capacity × duration)); overflow = max(0, pending − 10). Rate is in Hz and duration is in seconds.",
      controls: [control("rate", "Publisher rate", 1, 100, 1, 30, "Hz"), control("callback", "Callback duration", 5, 100, 5, 50, "ms"), control("duration", "Burst duration", 1, 20, 1, 5, "s")],
      metrics: [metric("capacity", "Processing capacity", "messages/s", 1), metric("utilization", "Offered load", "%", 1), metric("pending", "Pending message budget"), metric("overflow", "Beyond depth 10")],
      plot: {x: "rate", y: "pending"},
      compute: v => {
        const capacity = 1000 / v.callback;
        const pending = Math.max(0, Math.floor(v.rate * v.duration) - Math.floor(capacity * v.duration));
        return {capacity, utilization: v.rate / capacity * 100, pending, overflow: Math.max(0, pending - 10)};
      },
      levels: [
        {title: "Leave room for callbacks", task: "With each callback taking 50 ms, lower the publisher rate until the offered load is at most 50%.", active: ["rate"], initial: {rate: 30, callback: 50, duration: 5}, requirements: [range("utilization", 0, 50, "Keep offered load at or below 50%")], question: "What does a queue depth of 10 change?", options: [option("The amount of recent history that can be queued.", "History depth limits queued samples; it does not reduce the time spent inside a callback."), option("Each callback automatically becomes ten times faster.", "Processing speed depends on the callback and scheduler, not history depth."), option("The publisher is permanently limited to 10 Hz.", "Queue depth is a message count, not a publishing frequency.")], answer: 0, hint: "At 50 ms per callback, the model can process 20 messages/s. Half that load is 10 Hz."},
        {title: "Increase throughput", task: "Set the publisher to at least 40 Hz while keeping offered load at or below 80%. Adjust the hypothetical callback duration as well as the rate.", active: ["rate", "callback"], initial: {rate: 20, callback: 50, duration: 5}, requirements: [range("rate", 40, 100, "Publish at least 40 Hz"), range("utilization", 0, 80, "Use at most 80% of processing capacity"), range("overflow", 0, 0, "Stay within the queue budget")], question: "Which change addresses sustained overload?", options: [option("Only rename the node.", "Renaming changes graph identity, not throughput."), option("Reduce work per callback or reduce the arrival rate.", "Either change can bring processing capacity above the offered rate."), option("Increase queue depth forever.", "A finite queue delays overflow but does not fix a persistent throughput deficit.")], answer: 1, hint: "A 20 ms callback has capacity for 50 messages/s. A 40 Hz publisher uses 80%."},
        {title: "Budget a short burst", task: "Use a rate of at least 30 Hz and callbacks of at least 40 ms for a burst of at least 2 seconds. Allow 5–10 pending messages but no overflow.", active: ["rate", "callback", "duration"], initial: {rate: 40, callback: 50, duration: 5}, requirements: [range("rate", 30, 100, "Publish at least 30 Hz"), range("callback", 40, 100, "Keep callback duration at least 40 ms"), range("duration", 2, 20, "Run the burst for at least 2 seconds"), range("pending", 5, 10, "Leave 5–10 messages pending"), range("overflow", 0, 0, "Avoid exceeding depth 10")], question: "Why can this burst fit when a continuous stream at the same rate cannot?", options: [option("A full queue makes later callbacks faster.", "The model’s callback duration is unchanged."), option("DDS guarantees all bursts are lossless.", "This budget has no such guarantee and does not simulate DDS behavior."), option("The queue absorbs a temporary deficit, but a sustained deficit keeps growing.", "At 30 Hz with 25 messages/s of capacity, the backlog grows by roughly five messages each second.")], answer: 2, hint: "At 40 ms per callback the capacity is 25/s. Try 30 Hz for 2 seconds: the deficit is 10 messages."}
      ]
    }
  }, {
    id: "parameters", order: 3, level: "Beginner", title: "Configure and launch a graph",
    summary: "Change the talker’s timer with a parameter and start the four-node greeting pipeline from one launch file.",
    objective: "Distinguish launch arguments from node parameters, measure a live rate change, and recognize a validation problem in the current code.",
    sections: [
      {title: "A parameter belongs to a node", paragraphs: [
        "The talker declares rate_hz with a floating-point default of 2.0. Hertz (Hz) means events per second; the period is the time between events. The timer period in seconds is 1.0 / rate, so 5.0 Hz requests one callback every 0.2 seconds, or 200 ms. Use a floating-point value such as 5.0 so the parameter type matches its declaration.",
        "The listener does not have a rate_hz parameter: it reacts to arriving messages. Shouter declares a different parameter, suffix, which it reads in its subscription callback. Parameters configure a node; they are not a global dictionary shared by all nodes."
      ]},
      {title: "One launch argument feeds one node parameter", paragraphs: [
        "talk_listen.launch.py declares a launch argument named rate_hz and passes its resolved value to the talker’s parameter dictionary. The launch file starts four nodes: talker, listener, shouter, and another listener named shout_listener whose chatter subscription is remapped to shout.",
        "Stop the previous lesson’s processes with Ctrl+C in each terminal before launching this complete graph in terminal 1. Otherwise duplicate node names or additional publishers can make inspection confusing. Leave this launch running. The rate_hz:=5.0 launch argument sets the starting value; a later ros2 param set is a separate live operation."
      ], code: source + "\nros2 launch hello_ros talk_listen.launch.py rate_hz:=5.0", codeLabel: "Terminal 1: launch all four nodes"},
      {title: "Inspect a parameter, then change it", paragraphs: [
        "Open terminal 2 after the launch is running. List the nodes and the talker’s parameters, then read rate_hz: it should be 5.0. Setting it to 10.0 requests a 0.1-second timer period. The CLI should report a successful change.",
        "Talker.on_params cancels and recreates its timer when a new rate_hz value is positive. The stored parameter value and the timer’s effective rate agree in this normal path. If the CLI cannot find /talker, check that terminal 1 is still running and that both terminals share a domain."
      ], code: source + "\nros2 node list\nros2 param list /talker\nros2 param get /talker rate_hz\nros2 param set /talker rate_hz 10.0", codeLabel: "Terminal 2: inspect and update the running talker"},
      {title: "Verify the effect", paragraphs: [
        "Open terminal 3 and watch ros2 topic hz /chatter for several seconds. After the update, the observed arrival rate should be near 10 Hz. The timer requests a period; it does not guarantee exact timing. Scheduling and the monitor’s observation window affect the estimate. Press Ctrl+C in terminal 3 to stop this monitor; the graph in terminal 1 keeps running.",
        "The launch file is installed through setup.py’s data_files glob. After adding or changing installed launch assets, rebuild hello_ros and source the workspace overlay."
      ], code: source + "\nros2 topic hz /chatter", codeLabel: "Terminal 3: measure the resulting arrival rate"},
      {title: "A successful update can still hide a bug", paragraphs: [
        "The current implementation returns successful=True even for a nonpositive rate update, while leaving the existing timer untouched. The CLI can therefore report success and store a new parameter value without changing the timer. Do not use zero as a stop command: use Ctrl+C in terminal 1 when you finish. At startup, zero would also make 1.0 / rate fail.",
        "The browser lab reproduces this live-update validation gap so you can explore zero and negative requests without changing a running node. Keep real terminal updates positive. In a corrected implementation, the parameter callback would reject nonpositive values with an unsuccessful result and a clear reason."
      ]}
    ],
    commands: [
      {title: "Launch the pipeline — terminal 1", code: source + "\nros2 launch hello_ros talk_listen.launch.py rate_hz:=5.0", expect: "Four nodes start; the talker publishes greetings and the remapped listener hears uppercase output."},
      {title: "Inspect and update — terminal 2", code: source + "\nros2 param get /talker rate_hz\nros2 param set /talker rate_hz 10.0", expect: "The initial value is 5.0. The positive update reports success and rebuilds the timer."},
      {title: "Measure — terminal 3", code: source + "\nros2 topic hz /chatter", expect: "After enough messages, an observed arrival rate near 10 Hz. Ctrl+C stops only this monitor."}
    ],
    sourceFiles: ["ros2_ws/src/hello_ros/hello_ros/talker.py", "ros2_ws/src/hello_ros/hello_ros/shouter.py", "ros2_ws/src/hello_ros/launch/talk_listen.launch.py", "ros2_ws/src/hello_ros/setup.py"],
    resources: [{title: "Jazzy: understanding parameters", url: "https://docs.ros.org/en/jazzy/Tutorials/Beginner-CLI-Tools/Understanding-ROS2-Parameters/Understanding-ROS2-Parameters.html"}, {title: "Jazzy: using launch", url: "https://docs.ros.org/en/jazzy/Tutorials/Beginner-CLI-Tools/Launching-Multiple-Nodes/Launching-Multiple-Nodes.html"}],
    experiment: {
      title: "Does the requested rate take effect?", intro: "Follow the actual on_params branch: positive values rebuild the timer; nonpositive live updates leave the old timer running.", lessonHref: "#concept", lessonLabel: "Review the lesson",
      modelNote: "Models a live parameter update in this workspace’s current talker.py, not startup. Each control change calculates a fresh scenario using the displayed Previous timer rate; it does not remember earlier slider positions. Assumes a floating-point parameter and ideal periodic callbacks with no scheduling delay. floor rounds down to a whole number of ticks. A production callback should reject invalid values explicitly.",
      formula: "effective rate (Hz) = requested rate if requested > 0, otherwise previous rate; period (ms) = 1000 / effective rate; ticks = floor(effective rate × observation seconds). Mismatch = 1 when the stored request differs from the effective rate, otherwise 0.",
      controls: [control("requested", "Requested rate", -2, 20, 0.5, 2, "Hz"), control("seconds", "Observation window", 1, 10, 1, 2, "s"), control("previous", "Previous timer rate", 1, 20, 1, 2, "Hz")],
      metrics: [metric("effective", "Effective timer rate", "Hz", 1), metric("period", "Timer period", "ms", 1), metric("ticks", "Ideal timer ticks"), metric("mismatch", "Parameter/timer mismatch (0 or 1)")],
      plot: {x: "requested", y: "effective"},
      compute: v => {const effective = v.requested > 0 ? v.requested : v.previous; return {effective, period: 1000 / effective, ticks: Math.floor(effective * v.seconds), mismatch: Number(v.requested !== effective)};},
      levels: [
        {title: "Convert hertz to a period", task: "Set a positive rate that gives one callback every 250 ms.", active: ["requested"], initial: {requested: 2, seconds: 2, previous: 2}, requirements: [range("period", 250, 250, "Reach a 250 ms timer period")], question: "What rate corresponds to a 250 ms period?", options: [option("250 Hz", "Hertz is callbacks per second; milliseconds must first be converted to seconds."), option("4 Hz", "One callback every 0.25 s gives 1 / 0.25 = 4 callbacks per second."), option("0.25 Hz", "A 0.25 Hz timer waits four seconds between callbacks.")], answer: 1, hint: "Use rate = 1000 / period in milliseconds."},
        {title: "Plan an observation window", task: "Use a 100 ms timer period and choose a window containing exactly 30 ideal timer ticks.", active: ["requested", "seconds"], initial: {requested: 2, seconds: 2, previous: 2}, requirements: [range("period", 100, 100, "Set a 100 ms timer period"), range("ticks", 30, 30, "Observe 30 ideal ticks")], question: "Why can ros2 topic hz briefly differ from 10 Hz?", options: [option("It estimates arrivals over a window and scheduling can introduce jitter.", "The requested period is a target, while the CLI observes actual received messages."), option("The rate parameter belongs to every node automatically.", "rate_hz belongs to the talker; subscriptions react to incoming data."), option("Setting 10.0 means ten messages total.", "The parameter is a frequency, not a finite message count.")], answer: 0, hint: "A 100 ms period is 10 Hz. Thirty ticks then require three seconds."},
        {title: "Expose the validation gap", task: "Request exactly 0 Hz while the previous timer was at least 5 Hz. Choose a window that still produces at least 10 ideal ticks, and observe the mismatch.", active: ["requested", "seconds", "previous"], initial: {requested: 2, seconds: 2, previous: 2}, requirements: [range("requested", 0, 0, "Request exactly 0 Hz in this browser model"), range("previous", 5, 20, "Start from a timer of at least 5 Hz"), range("ticks", 10, 200, "Keep at least 10 ideal ticks"), range("mismatch", 1, 1, "Expose the stored-value/timer mismatch")], question: "What should a corrected parameter callback do for a nonpositive rate?", options: [option("Report success and quietly retain the old timer.", "That is the current gap: stored configuration and behavior can disagree."), option("Divide by the new value before checking it.", "Zero would cause division by zero, and negative periods are not valid here."), option("Reject the value with an unsuccessful result and a clear reason.", "Validation should fail before changing the parameter or timer, keeping configuration consistent with behavior.")], answer: 2, hint: "Set the previous rate to 5 Hz, request 0 Hz, and observe for two seconds. This is a browser exercise, not a command to run on the node."}
      ]
    }
  }, {
    id: "services", order: 4, level: "Beginner", title: "Request a service and read its response",
    summary: "Call the talker’s private reset service and trace how it changes the next greeting without stopping the node.",
    objective: "Discover a service type, send its empty Trigger request, and distinguish the returned acknowledgement from later topic messages.",
    sections: [
      {title: "A stream and a request are different", paragraphs: [
        "The chatter topic keeps sending messages while the talker runs. The reset service runs only when a client asks. Each service call has a request and a response; this example uses std_srvs/srv/Trigger, whose request has no fields and whose response contains success and message.",
        "Stop the previous lesson’s launch with Ctrl+C before starting this example. In terminal 1, start one talker and leave it running. It provides the reset service as well as publishing greetings."
      ], code: source + "\nros2 run hello_ros talker", codeLabel: "Terminal 1: start the service server"},
      {title: "Discover the service name and type", paragraphs: [
        "Open terminal 2 while the talker runs. The talker creates the service as ~/reset. Here the tilde is a ROS private name: with the node named talker in the root namespace, it expands to /talker/reset. Renaming or namespacing the node changes that service path.",
        "ros2 service type should report std_srvs/srv/Trigger. In the interface definition, the --- separator divides the request above from the response below. There are no request fields; the response has bool success and string message."
      ], code: source + "\nros2 service list -t\nros2 service type /talker/reset\nros2 interface show std_srvs/srv/Trigger", codeLabel: "Terminal 2: inspect the active service"},
      {title: "Read the callback’s contract", paragraphs: [
        "on_reset saves the current counter, sets it to zero, then returns success=True with a message such as count reset from 12 to 0. It does not destroy the publisher, cancel the timer, or restart the process.",
        "tick publishes the current counter and then increments it. Therefore the first tick after a reset publishes hello 0, after which the in-memory counter is already 1. The returned old count is not necessarily the number in the last displayed message; the counter records the next number to publish. The following Python excerpt is for reading, not a shell command."
      ], code: "old = self.count\nself.count = 0\nresponse.success = True\nresponse.message = f'count reset from {old} to 0'\nreturn response", codeLabel: "Python excerpt: the reset steps in Talker.on_reset"},
      {title: "Call it from a second terminal", paragraphs: [
        "Keep the talker running in terminal 1. In terminal 2, call the service with '{}', an empty request. The CLI prints a response with success=True and the old count. In terminal 1, look for the reset log entry followed by a new hello 0 from a later timer callback.",
        "The exact old count depends on when the reset runs relative to timer callbacks. Receiving the service response does not tell you whether the next greeting has already appeared in another terminal. If the CLI waits for the service, confirm that the talker is still running, both terminals share a domain, and the node has not been renamed. Stop a waiting CLI with Ctrl+C."
      ], code: source + "\nros2 service call /talker/reset std_srvs/srv/Trigger '{}'", codeLabel: "Terminal 2: request one reset"},
      {title: "Choose a short service operation", paragraphs: [
        "Reset is a suitable service operation because it is short and returns a result immediately. This node’s simple event loop also runs its timer callbacks, so blocking work inside the service callback would delay other work.",
        "For a long robot movement that needs progress and cancellation, use an action rather than keeping this short service callback busy. Later lessons follow the workspace’s GoToGoal action through feedback and cancellation."
      ]}
    ],
    commands: [
      {title: "Run the server — terminal 1", code: source + "\nros2 run hello_ros talker", expect: "Increasing hello N messages and a /talker/reset service."},
      {title: "Inspect the request and response — terminal 2", code: source + "\nros2 interface show std_srvs/srv/Trigger\nros2 service type /talker/reset", expect: "An empty request above the --- separator; bool success and string message below. The active service type is std_srvs/srv/Trigger."},
      {title: "Reset — terminal 2", code: source + "\nros2 service call /talker/reset std_srvs/srv/Trigger '{}'", expect: "success=True and a message reporting the old counter. The next timer publication starts at hello 0."}
    ],
    sourceFiles: ["ros2_ws/src/hello_ros/hello_ros/talker.py", "ros2_ws/src/hello_ros/package.xml"],
    resources: [{title: "Jazzy: understanding services", url: "https://docs.ros.org/en/jazzy/Tutorials/Beginner-CLI-Tools/Understanding-ROS2-Services/Understanding-ROS2-Services.html"}, {title: "Trigger service definition", url: "https://docs.ros.org/en/jazzy/p/std_srvs/srv/Trigger.html"}],
    experiment: {
      title: "Trace a counter reset", intro: "Schedule one reset in an ideal timer run. Compare the returned count, final stored count, and last greeting. When reset and tick share a time, this model runs reset first; a tick at the observation end is included.", lessonHref: "#concept", lessonLabel: "Review the lesson",
      modelNote: "An ideal event trace starting with count = 0. The first tick occurs after one full period: 0.5 s at 2 Hz. A reset exactly on a tick runs just before that tick in this model. Actual ROS callback ordering and scheduling need not match this chosen rule. If reset is outside the observation window, no response has occurred; Count before reset / end then shows the count at the window’s end.",
      formula: "Timer ticks occur at 1 / rate, 2 / rate, and so on, in seconds. Tick: publish count, then add 1. Reset: save the old count, set count to 0, then report the old count in the response. Include a tick at the observation end; process a simultaneous reset first.",
      controls: [control("resetAt", "Reset at", 0, 10, 0.5, 1, "s"), control("rate", "Timer rate", 1, 10, 1, 2, "Hz"), control("end", "Observe through", 2, 20, 1, 6, "s")],
      metrics: [metric("returnedCount", "Count before reset / end"), metric("storedCount", "Final stored counter"), metric("lastGreeting", "Last hello number"), metric("resetApplied", "Reset occurred (0 or 1)")],
      plot: {x: "resetAt", y: "storedCount"},
      compute: v => {
        const ticks = Math.floor(v.end * v.rate + 1e-9);
        const before = Math.min(ticks, Math.max(0, Math.ceil(v.resetAt * v.rate - 1e-9) - 1));
        const resetApplied = Number(v.resetAt <= v.end);
        const storedCount = resetApplied ? ticks - before : ticks;
        const lastGreeting = resetApplied && ticks > before ? storedCount - 1 : ticks - 1;
        return {returnedCount: before, storedCount, lastGreeting, resetApplied};
      },
      levels: [
        {title: "Reset before the next greeting", task: "At 2 Hz over six seconds, choose a reset time that returns an old count of 6 and leaves the final stored count at 6. A reset on a tick happens first in this model.", active: ["resetAt"], initial: {resetAt: 1, rate: 2, end: 6}, requirements: [range("returnedCount", 6, 6, "Return an old count of 6"), range("storedCount", 6, 6, "Finish with a stored count of 6"), range("resetApplied", 1, 1, "Apply the reset during the run")], question: "What does the reset callback change?", options: [option("It resets the counter and leaves the timer running.", "The callback assigns count = 0 and returns a response; it never cancels the timer."), option("It deletes the chatter topic permanently.", "The publisher remains active."), option("It stops all nodes in the domain.", "This request affects one service callback in the talker.")], answer: 0, hint: "The ticks at 0.5 through 3.0 s publish six messages. Reset at 3.5 s, just before the next tick in this model."},
        {title: "Read the response precisely", task: "Increase the rate to 4 Hz. Reset so the service reports 11, then observe through six seconds and finish with a stored count of 13.", active: ["resetAt", "rate"], initial: {resetAt: 1, rate: 2, end: 6}, requirements: [range("rate", 4, 4, "Use a 4 Hz timer"), range("returnedCount", 11, 11, "Return an old count of 11"), range("storedCount", 13, 13, "Finish with a stored count of 13")], question: "Why can the old count be one larger than the last greeting’s number?", options: [option("The service fabricates a count.", "The response reports the actual in-memory count before resetting it."), option("tick increments count after publishing it.", "After hello 10 is published, the next number stored is 11."), option("Trigger adds one automatically.", "Trigger only defines request and response fields; it does not alter application values.")], answer: 1, hint: "At 4 Hz, eleven ticks occur before 3.0 s. A reset at 3.0 s runs before that moment’s tick in this model."},
        {title: "Separate acknowledgement from execution", task: "Arrange for the reset to report 19, with exactly one tick afterward. End with stored count 1 and a last greeting of hello 0.", active: ["resetAt", "rate", "end"], initial: {resetAt: 1, rate: 2, end: 6}, requirements: [range("returnedCount", 19, 19, "Return an old count of 19"), range("storedCount", 1, 1, "Allow exactly one tick after reset"), range("lastGreeting", 0, 0, "Make the final publication hello 0"), range("resetApplied", 1, 1, "Apply the reset during the run")], question: "Does a successful reset response mean a new hello 0 has already been published?", options: [option("Yes; every Trigger call publishes a topic message.", "Trigger has no built-in topic publication behavior."), option("Yes; resetting the field invokes tick immediately.", "on_reset does not call tick."), option("No; the reset changes the counter, and publication needs a separate timer callback.", "The reset callback does not publish. A later timer callback does; receiving the response alone does not tell you whether that tick has already run.")], answer: 2, hint: "Try 4 Hz, reset at 5 s, and observe through 5 s. The chosen tie-break rule runs reset just before the final tick."}
      ]
    }
  });
})();
