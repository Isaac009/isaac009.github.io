"""Run my_robot in Gazebo with ROS bridges and optional Gazebo and RViz windows."""
import os

from ament_index_python.packages import get_package_share_directory
from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument, IncludeLaunchDescription
from launch.conditions import IfCondition
from launch.launch_description_sources import PythonLaunchDescriptionSource
from launch.substitutions import IfElseSubstitution, LaunchConfiguration
from launch_ros.actions import Node


def generate_launch_description():
    share = get_package_share_directory('my_robot')
    ros_gz_sim = get_package_share_directory('ros_gz_sim')
    with open(os.path.join(share, 'urdf', 'my_robot.urdf')) as f:
        robot_description = f.read()

    sim_time = {'use_sim_time': True}       # follow Gazebo's clock, not the wall clock
    gui = LaunchConfiguration('gui')
    # The server (-s) runs the same physics and ROS bridges without rendering a window.
    flags = IfElseSubstitution(gui, if_value='-r ', else_value='-r -s ')

    return LaunchDescription([
        DeclareLaunchArgument('gui', default_value='true',
                              description='Open the Gazebo and RViz windows'),

        # Gazebo itself. -r starts it running instead of paused.
        IncludeLaunchDescription(
            PythonLaunchDescriptionSource(
                os.path.join(ros_gz_sim, 'launch', 'gz_sim.launch.py')),
            launch_arguments={
                'gz_args': [flags, os.path.join(share, 'worlds', 'playground.sdf')],
                'on_exit_shutdown': 'true',
            }.items()),

        Node(package='robot_state_publisher', executable='robot_state_publisher',
             parameters=[{'robot_description': robot_description}, sim_time]),

        # Drops the robot into the world, 5 cm up so that it lands on its wheels.
        Node(package='ros_gz_sim', executable='create', output='screen',
             arguments=['-topic', 'robot_description', '-name', 'my_robot', '-z', '0.05']),

        # Carries messages between Gazebo and ROS.   ] is ROS to Gazebo,   [ is Gazebo to ROS.
        Node(package='ros_gz_bridge', executable='parameter_bridge', output='screen',
             arguments=[
                 '/cmd_vel@geometry_msgs/msg/Twist]gz.msgs.Twist',
                 '/odom@nav_msgs/msg/Odometry[gz.msgs.Odometry',
                 '/tf@tf2_msgs/msg/TFMessage[gz.msgs.Pose_V',
                 '/joint_states@sensor_msgs/msg/JointState[gz.msgs.Model',
                 '/clock@rosgraph_msgs/msg/Clock[gz.msgs.Clock',
             ]),

        Node(package='rviz2', executable='rviz2', condition=IfCondition(gui),
             parameters=[sim_time],
             arguments=['-d', os.path.join(share, 'rviz', 'robot.rviz')]),
    ])
