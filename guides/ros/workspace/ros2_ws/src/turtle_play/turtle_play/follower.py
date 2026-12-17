"""Spawns turtle2 and makes it chase a TF2 frame (turtle1 by default)."""
import math

from geometry_msgs.msg import Twist
import rclpy
from rclpy.node import Node
from rclpy.time import Time
from tf2_ros import Buffer, TransformException, TransformListener
from turtlesim.srv import Spawn


class Follower(Node):
    def __init__(self):
        super().__init__('follower')
        self.declare_parameter('target', 'turtle1')

        self.buffer = Buffer()                                  # remembers recent transforms
        self.listener = TransformListener(self.buffer, self)    # fills the buffer from /tf

        spawn = self.create_client(Spawn, '/spawn')
        spawn.wait_for_service()
        spawn.call_async(Spawn.Request(x=2.0, y=2.0, theta=0.0, name='turtle2'))

        self.pub = self.create_publisher(Twist, '/turtle2/cmd_vel', 10)
        self.create_timer(0.05, self.control)

    def control(self):
        target = self.get_parameter('target').value
        try:
            # "Where is the target, as seen from turtle2?"  Time() means the latest available.
            t = self.buffer.lookup_transform('turtle2', target, Time())
        except TransformException as error:
            self.get_logger().warning(f'Waiting: {error}', throttle_duration_sec=2.0)
            return

        # In turtle2's own frame, x is straight ahead and y is to its left.
        x = t.transform.translation.x
        y = t.transform.translation.y
        distance = math.hypot(x, y)

        cmd = Twist()
        if distance > 0.1:
            cmd.angular.z = 4.0 * math.atan2(y, x)
            cmd.linear.x = min(1.5 * distance, 3.0)
        self.pub.publish(cmd)


def main():
    rclpy.init()
    node = Follower()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == '__main__':
    main()
