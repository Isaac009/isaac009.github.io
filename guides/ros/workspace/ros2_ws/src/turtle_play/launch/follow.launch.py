"""Turtle2 follows turtle1, using TF2. Drive turtle1 with the waypoints client."""
from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument
from launch.substitutions import LaunchConfiguration
from launch_ros.actions import Node


def generate_launch_description():
    return LaunchDescription([
        DeclareLaunchArgument('target', default_value='turtle1'),

        Node(package='turtlesim', executable='turtlesim_node', name='turtlesim'),
        Node(package='turtle_play', executable='goto_server', output='screen'),

        # The same program twice, once per turtle.
        Node(package='turtle_play', executable='turtle_tf', name='turtle1_tf',
             parameters=[{'turtle': 'turtle1'}]),
        Node(package='turtle_play', executable='turtle_tf', name='turtle2_tf',
             parameters=[{'turtle': 'turtle2'}]),

        # A fixed point 1 m behind turtle1.
        Node(package='tf2_ros', executable='static_transform_publisher', name='tail_tf',
             arguments=['--x', '-1.0', '--frame-id', 'turtle1', '--child-frame-id', 'tail']),

        Node(package='turtle_play', executable='follower', output='screen',
             parameters=[{'target': LaunchConfiguration('target')}]),
    ])
