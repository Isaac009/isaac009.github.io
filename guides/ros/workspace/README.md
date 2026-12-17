# ROS 2 Jazzy course workspace

The downloadable companion to the ROS course: greetings, turtlesim control and actions, TF, a wheeled robot, and recorded example data.

## Prerequisites

Use Ubuntu 24.04, Bash, system Python 3.12, and [ROS 2 Jazzy desktop](https://docs.ros.org/en/jazzy/Installation/Ubuntu-Install-Debs.html). Turtlesim and RViz need a graphical desktop. The Gazebo window also needs a working graphics driver. These examples run in simulation and do not control physical hardware.

Download `ros-course.zip` and extract its `ros-course/` directory into your home folder:

```bash
unzip ~/Downloads/ros-course.zip -d ~
sudo apt update
sudo apt install ros-dev-tools python3-matplotlib ros-jazzy-rosbag2-storage-mcap
```

Initialize rosdep once if this computer has not already been initialized, then update its package index:

```bash
if [ ! -f /etc/ros/rosdep/sources.list.d/20-default.list ]; then
  sudo rosdep init
fi
rosdep update
```

## Build

```bash
source ~/ros-course/ros_env.sh
cd ~/ros-course/ros2_ws
rosdep install --from-paths src --ignore-src --rosdistro jazzy -y
colcon build --symlink-install
source install/setup.bash
```

rosdep installs the declared dependencies, including the ROS–Gazebo simulator and bridge packages. Resolve any dependency or build errors before continuing. Nothing in this archive is already compiled.

## Every new terminal

```bash
source ~/ros-course/ros_env.sh
python3 --version
ros2 pkg executables hello_ros
ros2 interface show turtle_interfaces/action/GoToGoal
```

Expect Python 3.12, the `talker`, `listener`, and `shouter` executables, and the custom action's goal, result, and feedback fields. The setup script prefers Ubuntu's Python, sources Jazzy, and sources this workspace's overlay when it exists. It deactivates Conda environments when the Conda shell function is available. It defaults `ROS_DOMAIN_ID` to `42` but preserves a value you already set. Use the same domain in all terminals for an exercise. Set `export ROS_DOMAIN_ID=42` if you need to align them.

If a previous build used the wrong Python for action generation, source `~/ros-course/ros_env.sh` and run `colcon build --symlink-install --cmake-clean-cache` from `~/ros-course/ros2_ws`. This refreshes CMake's cached interpreter selection.

## First demo

Terminal 1:

```bash
source ~/ros-course/ros_env.sh
ros2 launch hello_ros talk_listen.launch.py rate_hz:=5.0
```

This starts four nodes: a talker, a listener, a shouter, and a remapped listener for the uppercase output. Stop an older copy of the same demo before launching another one.

Terminal 2:

```bash
source ~/ros-course/ros_env.sh
ros2 topic echo /chatter --once
ros2 param set /talker rate_hz 10.0
ros2 service call /talker/reset std_srvs/srv/Trigger '{}'
```

Expect one greeting, a successful positive rate update, and a response reporting the counter reset. The next timer publication after reset starts at `hello 0`. Use Ctrl+C in terminal 1 to stop the launch.

## Run Gazebo without a display

Lesson 11 opens the Gazebo and RViz windows by default. If you have no display or the graphics driver fails, stop the old launch with Ctrl+C and use the terminal-only version from lesson 12.

```bash
source ~/ros-course/ros_env.sh
ros2 launch my_robot sim.launch.py gui:=false
```

Leave that terminal open. The same world, physics and ROS bridges run in both modes. Check the clock and odometry in a second terminal using the steps in lesson 12.

## Included examples

- `ros2_ws/src/hello_ros`: topics, parameters, launch, and a Trigger service.
- `ros2_ws/src/turtle_interfaces` and `turtle_play`: a custom action, feedback controllers, waypoints, and TF following.
- `ros2_ws/src/my_robot`: URDF, RViz, a kinematic base, and a Gazebo world and bridge.
- `bags/drive`, `bags/drive2`, and `bags/replay`: recorded turtlesim commands and poses. `bags/plot_bags.py` plots their paths. Recording dates have been removed; relative timing, message values, and counts are preserved.
- `go_to_goal.yaml` and `shouter.yaml`: optional parameter examples. The launch uses its own packaged `turtle_play/config/go_to_goal.yaml`.

The lessons describe the code as provided, including its limitations. In particular, use positive floating-point `rate_hz` values: the talker's live callback currently reports success for nonpositive values without changing the running timer. Generated lint tests are included, but they do not test robot behavior. License declarations from the source are preserved; `turtle_play` and `turtle_interfaces` still contain their original unresolved license placeholders.

Rebuild after adding executables, generated interfaces, launch files, or model assets. `--symlink-install` usually makes ordinary Python source edits visible without a rebuild. See [PACKAGING.md](PACKAGING.md) only if you maintain or regenerate the public archive.
