cmake_minimum_required(VERSION 3.8)
project(turtle_interfaces)

# Follow the PATH prepared by ros_env.sh even when a terminal inherited
# CONDA_PREFIX or VIRTUAL_ENV without the corresponding shell functions.
set(Python3_FIND_VIRTUALENV STANDARD)

find_package(ament_cmake REQUIRED)
find_package(rosidl_default_generators REQUIRED)

rosidl_generate_interfaces(${PROJECT_NAME}
  "action/GoToGoal.action"
)

ament_export_dependencies(rosidl_default_runtime)
ament_package()
