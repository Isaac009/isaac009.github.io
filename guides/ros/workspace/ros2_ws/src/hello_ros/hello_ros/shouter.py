"""Subscribes to `chatter`, uppercases each message, and republishes it on `shout`.

This is the most common shape of a ROS node: input topic -> processing -> output topic.
Real examples: raw image -> rectified image, lidar scan -> obstacles, path -> velocity command.
"""
import rclpy
from rclpy.node import Node
from std_msgs.msg import String


class Shouter(Node):
    def __init__(self):
        super().__init__('shouter')
        # Declare the parameter and its default. ROS rejects get/set on
        # parameters that were never declared, which catches typos.
        self.declare_parameter('suffix', '!')
        # Create the publisher first, so it exists before the first message arrives.
        self.pub = self.create_publisher(String, 'shout', 10)
        self.create_subscription(String, 'chatter', self.on_msg, 10)

    def on_msg(self, msg):
        # The work happens in the subscription callback: each incoming message
        # immediately produces an outgoing one. Keep callbacks fast, because a slow
        # one delays every other callback in this node.
        # Read the parameter on every message, so a `ros2 param set` takes
        # effect on the very next one. No on-set callback is needed here
        # (the talker needs one only because it has to rebuild its timer).
        suffix = self.get_parameter('suffix').value
        out = String(data=msg.data.upper() + suffix)
        self.pub.publish(out)
        self.get_logger().info(f'"{msg.data}" -> "{out.data}"')


def main():
    rclpy.init()
    node = Shouter()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == '__main__':
    main()
