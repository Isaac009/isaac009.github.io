"""Steers turtle1 to a goal position using its pose as feedback (closed loop)."""
import math

from geometry_msgs.msg import Twist
import rclpy
from rclpy.node import Node
from turtlesim.msg import Pose


class GoToGoal(Node):
    def __init__(self):
        super().__init__('go_to_goal')
        self.declare_parameter('goal_x', 8.0)
        self.declare_parameter('goal_y', 8.0)
        self.declare_parameter('tolerance', 0.1)   # stop within 0.1 turtlesim units
        self.declare_parameter('k_linear', 0.5)   # speed per unit of distance
        self.declare_parameter('k_angular', 20.0)

        self.pose = None        # latest pose; None until the first message arrives
        self.arrived = False

        self.create_subscription(Pose, '/turtle1/pose', self.on_pose, 10)
        self.pub = self.create_publisher(Twist, '/turtle1/cmd_vel', 10)
        self.create_timer(0.05, self.control)      # control loop at 20 Hz

    def on_pose(self, msg):
        # Subscription callback: just remember the latest pose.
        self.pose = msg

    def control(self):
        if self.pose is None:
            return  # no pose received yet, so we can't steer

        goal_x = self.get_parameter('goal_x').value
        goal_y = self.get_parameter('goal_y').value
        tolerance = self.get_parameter('tolerance').value
        k_linear = self.get_parameter('k_linear').value
        k_angular = self.get_parameter('k_angular').value

        # 1. Measure the error: how far away is the goal, and in which direction?
        dx = goal_x - self.pose.x
        dy = goal_y - self.pose.y
        distance = math.hypot(dx, dy)
        target_heading = math.atan2(dy, dx)
        # Wrap the heading difference into [-pi, pi] so the turtle turns the short way round.
        heading_error = math.atan2(math.sin(target_heading - self.pose.theta),
                                   math.cos(target_heading - self.pose.theta))

        cmd = Twist()  # all zeros = stop

        if distance < tolerance:
            if not self.arrived:
                self.get_logger().info(
                    f'Arrived at ({self.pose.x:.2f}, {self.pose.y:.2f})')
                self.arrived = True
            self.pub.publish(cmd)
            return
        self.arrived = False

        self.get_logger().info(
            f'k angular {k_angular:.2f} rad/s')

        # 2. Turn towards the goal: the bigger the heading error, the faster we turn.
        cmd.angular.z = k_angular * heading_error
        # 3. Drive forward only when roughly facing the goal; slow down as we get close.
        if abs(heading_error) < 0.5:
            cmd.linear.x = min(k_linear * distance, 2.0)

        self.pub.publish(cmd)
        self.get_logger().info(
            f'distance {distance:.2f} m, heading error {math.degrees(heading_error):.0f} deg',
            throttle_duration_sec=1.0)   # log at most once a second


def main():
    rclpy.init()
    node = GoToGoal()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == '__main__':
    main()
