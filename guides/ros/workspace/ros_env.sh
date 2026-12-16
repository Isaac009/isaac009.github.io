# Source in Bash: source ~/ros-course/ros_env.sh
# ROS 2 Jazzy binary packages on Ubuntu 24.04 use the system Python 3.12.
if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  printf '%s\n' 'Source this file instead: source ~/ros-course/ros_env.sh' >&2
  exit 1
fi

if [[ ! -f /opt/ros/jazzy/setup.bash ]]; then
  printf '%s\n' 'ROS 2 Jazzy was not found in /opt/ros/jazzy. Install Jazzy for Ubuntu 24.04 first.' >&2
  return 1
fi

if command -v conda >/dev/null 2>&1; then
  while [[ -n "${CONDA_PREFIX:-}" ]]; do
    conda deactivate 2>/dev/null || break
  done
fi
# Prefer Ubuntu tools over a Python environment earlier on PATH.
export PATH="/usr/bin:/bin:$PATH"
export PYENV_VERSION=system

source /opt/ros/jazzy/setup.bash
export ROS_DOMAIN_ID="${ROS_DOMAIN_ID:-42}"

_ros_course_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
if [[ -f "$_ros_course_dir/ros2_ws/install/setup.bash" ]]; then
  source "$_ros_course_dir/ros2_ws/install/setup.bash"
fi
unset _ros_course_dir

printf 'ROS 2 %s ready (python: %s, domain: %s)\n' "$ROS_DISTRO" "$(command -v python3)" "$ROS_DOMAIN_ID"
