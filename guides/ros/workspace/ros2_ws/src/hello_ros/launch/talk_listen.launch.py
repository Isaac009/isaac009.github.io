"""Starts the talker and listener together: `ros2 launch hello_ros talk_listen.launch.py`."""
from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument
from launch.substitutions import LaunchConfiguration
from launch_ros.actions import Node


def generate_launch_description():
    return LaunchDescription([
        DeclareLaunchArgument('rate_hz', default_value='2.0'),
        Node(package='hello_ros', executable='talker', output='screen',
             parameters=[{'rate_hz': LaunchConfiguration('rate_hz')}]),
        Node(package='hello_ros', executable='listener', output='screen'),
        Node(package='hello_ros', executable='shouter', output='screen'),
        # Same listener code, reused: rename the node and remap its input topic
        # so it listens to /shout instead of /chatter.
        Node(package='hello_ros', executable='listener', name='shout_listener',
             output='screen', remappings=[('chatter', 'shout')]),
    ])
