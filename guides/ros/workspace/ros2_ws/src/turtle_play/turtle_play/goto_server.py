"""Action server: drives turtle1 to a requested point, with feedback and cancel."""
import math
import time

from geometry_msgs.msg import Twist
import rclpy
from rclpy.action import ActionServer, CancelResponse, GoalResponse
from rclpy.callback_groups import ReentrantCallbackGroup
from rclpy.executors import ExternalShutdownException, MultiThreadedExecutor
from rclpy.node import Node
from turtle_interfaces.action import GoToGoal
from turtlesim.msg import Pose


class GoToServer(Node):
    def __init__(self):
        super().__init__('goto_server')
        self.declare_parameter('tolerance', 0.1)
        self.declare_parameter('k_linear', 1.5)
        self.declare_parameter('k_angular', 4.0)

        self.pose = None
        self.busy = False   # True while a goal is being driven

        # Reentrant: these callbacks may run at the same time as each other.
        group = ReentrantCallbackGroup()
        self.create_subscription(
            Pose, '/turtle1/pose', self.on_pose, 10, callback_group=group)
        self.pub = self.create_publisher(Twist, '/turtle1/cmd_vel', 10)
        self.server = ActionServer(
            self, GoToGoal, 'go_to',
            goal_callback=self.on_goal,        # accept or reject?
            cancel_callback=self.on_cancel,    # allow cancelling?
            execute_callback=self.execute,     # do the work
            callback_group=group)

    def on_pose(self, msg):
        self.pose = msg

    def on_goal(self, goal):
        if self.pose is None:
            self.get_logger().warning('Rejected: no pose yet, is turtlesim running?')
            return GoalResponse.REJECT
        if self.busy:
            self.get_logger().warning('Rejected: already driving to a goal')
            return GoalResponse.REJECT
        if not (0.0 <= goal.x <= 11.0 and 0.0 <= goal.y <= 11.0):
            self.get_logger().warning(f'Rejected: ({goal.x}, {goal.y}) is outside the window')
            return GoalResponse.REJECT
        self.busy = True
        return GoalResponse.ACCEPT

    def on_cancel(self, goal_handle):
        return CancelResponse.ACCEPT

    def execute(self, goal_handle):
        goal = goal_handle.request
        self.get_logger().info(f'Driving to ({goal.x:.2f}, {goal.y:.2f})')
        start = time.monotonic()
        try:
            while rclpy.ok():
                if goal_handle.is_cancel_requested:
                    goal_handle.canceled()
                    self.get_logger().info('Canceled')
                    break

                distance, heading_error = self.errors(goal)
                if distance < self.get_parameter('tolerance').value:
                    goal_handle.succeed()
                    self.get_logger().info('Arrived')
                    break

                cmd = Twist()
                cmd.angular.z = self.get_parameter('k_angular').value * heading_error
                if abs(heading_error) < 0.5:
                    cmd.linear.x = min(self.get_parameter('k_linear').value * distance, 2.0)
                self.pub.publish(cmd)

                goal_handle.publish_feedback(
                    GoToGoal.Feedback(distance_remaining=distance))
                time.sleep(0.05)   # 20 Hz
        finally:
            if rclpy.ok():
                self.pub.publish(Twist())   # always stop, however we got here
            self.busy = False

        return GoToGoal.Result(
            final_x=self.pose.x, final_y=self.pose.y,
            elapsed=time.monotonic() - start)

    def errors(self, goal):
        """Return the distance to the goal and the wrapped heading error."""
        dx = goal.x - self.pose.x
        dy = goal.y - self.pose.y
        diff = math.atan2(dy, dx) - self.pose.theta
        return math.hypot(dx, dy), math.atan2(math.sin(diff), math.cos(diff))


def main():
    rclpy.init()
    node = GoToServer()
    try:
        rclpy.spin(node, executor=MultiThreadedExecutor())
    except (KeyboardInterrupt, ExternalShutdownException):
        pass
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == '__main__':
    main()
