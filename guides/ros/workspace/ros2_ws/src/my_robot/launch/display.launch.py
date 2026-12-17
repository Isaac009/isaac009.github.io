"""Shows my_robot in RViz, with a pretend base that obeys /cmd_vel."""
import os

from ament_index_python.packages import get_package_share_directory
from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument
from launch.conditions import IfCondition
from launch.substitutions import LaunchConfiguration
from launch_ros.actions import Node


def generate_launch_description():
    share = get_package_share_directory('my_robot')
    with open(os.path.join(share, 'urdf', 'my_robot.urdf')) as f:
        robot_description = f.read()

    return LaunchDescription([
        DeclareLaunchArgument('base', default_value='true'),

        # Reads the URDF and /joint_states, and publishes a transform for every link.
        Node(package='robot_state_publisher', executable='robot_state_publisher',
             parameters=[{'robot_description': robot_description}]),

        Node(package='my_robot', executable='fake_base', output='screen',
             condition=IfCondition(LaunchConfiguration('base'))),

        Node(package='rviz2', executable='rviz2',
             arguments=['-d', os.path.join(share, 'rviz', 'robot.rviz')]),
    ])
