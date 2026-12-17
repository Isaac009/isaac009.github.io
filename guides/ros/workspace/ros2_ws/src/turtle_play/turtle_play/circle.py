from geometry_msgs.msg import Twist
import rclpy
from rclpy.node import Node


class Circle(Node):
    def __init__(self):
        super().__init__('circle')
        self.declare_parameter('speed', 2.0)
        self.declare_parameter('turn_rate', 1.0)
        self.pub = self.create_publisher(Twist, '/turtle1/cmd_vel', 10)
        self.create_timer(0.1, self.tick)

    def tick(self):
        cmd = Twist()
        cmd.linear.x = self.get_parameter('speed').value
        cmd.angular.z = self.get_parameter('turn_rate').value
        self.pub.publish(cmd)


def main():
    rclpy.init()
    node = Circle()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == '__main__':
    main()
