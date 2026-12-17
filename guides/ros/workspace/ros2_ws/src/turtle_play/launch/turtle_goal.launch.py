"""Starts turtlesim and go_to_goal together, with gains loaded from a YAML file."""
import os

from ament_index_python.packages import get_package_share_directory
from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument
from launch.substitutions import LaunchConfiguration
from launch_ros.actions import Node
from launch_ros.parameter_descriptions import ParameterValue


def generate_launch_description():
    config = os.path.join(
        get_package_share_directory('turtle_play'), 'config', 'go_to_goal.yaml')

    return LaunchDescription([
        DeclareLaunchArgument('goal_x', default_value='8.0'),
        DeclareLaunchArgument('goal_y', default_value='8.0'),
        DeclareLaunchArgument('k_angular', default_value='4.0'),

        Node(package='turtlesim', executable='turtlesim_node', name='turtlesim'),

        Node(
            package='turtle_play',
            executable='go_to_goal',
            name='go_to_goal',
            output='screen',
            parameters=[
                config,   # 1. everything from the file
                {         # 2. then these override it
                    'goal_x': ParameterValue(LaunchConfiguration('goal_x'), value_type=float),
                    'goal_y': ParameterValue(LaunchConfiguration('goal_y'), value_type=float),
                    'k_angular': ParameterValue(
                        LaunchConfiguration('k_angular'), value_type=float),
                },
            ],
        ),
    ])
