"""Broadcasts one turtle's pose as a TF2 transform: world -> turtle."""
import math

from geometry_msgs.msg import TransformStamped
import rclpy
from rclpy.node import Node
from tf2_ros import TransformBroadcaster
from turtlesim.msg import Pose


class TurtleTf(Node):
    def __init__(self):
        super().__init__('turtle_tf')
        self.turtle = self.declare_parameter('turtle', 'turtle1').value
        self.broadcaster = TransformBroadcaster(self)
        self.create_subscription(Pose, f'/{self.turtle}/pose', self.on_pose, 10)

    def on_pose(self, msg):
        t = TransformStamped()
        t.header.stamp = self.get_clock().now().to_msg()   # when was this true?
        t.header.frame_id = 'world'                        # parent frame
        t.child_frame_id = self.turtle                     # child frame
        t.transform.translation.x = msg.x
        t.transform.translation.y = msg.y
        # Rotations are quaternions. For a flat turn by theta, only z and w matter.
        t.transform.rotation.z = math.sin(msg.theta / 2)
        t.transform.rotation.w = math.cos(msg.theta / 2)
        self.broadcaster.sendTransform(t)


def main():
    rclpy.init()
    node = TurtleTf()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == '__main__':
    main()
