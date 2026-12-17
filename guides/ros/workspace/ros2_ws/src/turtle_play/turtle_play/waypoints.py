"""Action client: sends turtle1 through a list of waypoints, one at a time."""
from action_msgs.msg import GoalStatus
import rclpy
from rclpy.action import ActionClient
from rclpy.node import Node
from rclpy.signals import SignalHandlerOptions
from turtle_interfaces.action import GoToGoal


class WaypointClient(Node):
    def __init__(self):
        super().__init__('waypoint_client')
        # A flat list: x1, y1, x2, y2, ... (parameters can't hold lists of pairs)
        self.declare_parameter(
            'waypoints', [2.0, 2.0, 9.0, 2.0, 9.0, 9.0, 2.0, 9.0, 2.0, 2.0])
        self.client = ActionClient(self, GoToGoal, 'go_to')
        self.goal_handle = None   # the goal being driven right now, if any

    def on_feedback(self, msg):
        self.get_logger().info(
            f'  {msg.feedback.distance_remaining:.2f} m to go',
            throttle_duration_sec=1.0)

    def wait_for(self, future):
        """Spin until the future is done. Return its result, or None if the server died."""
        while not future.done():
            # Short waits, so we regularly notice Ctrl-C and a missing server.
            rclpy.spin_until_future_complete(self, future, timeout_sec=0.5)
            if not future.done() and not self.client.server_is_ready():
                self.get_logger().error('  The server has gone away')
                return None
        return future.result()

    def go_to(self, x, y):
        """Drive to one point and wait. Return True if the turtle arrived."""
        goal = GoToGoal.Goal(x=x, y=y)

        # Wait 1: does the server accept the goal?
        goal_handle = self.wait_for(
            self.client.send_goal_async(goal, feedback_callback=self.on_feedback))
        if goal_handle is None:
            return False
        if not goal_handle.accepted:
            self.get_logger().error('  Rejected by the server')
            return False

        # Wait 2: how did it end?
        self.goal_handle = goal_handle
        response = self.wait_for(goal_handle.get_result_async())
        self.goal_handle = None
        if response is None:
            return False

        # The response has a .status (how it ended) and a .result (your three fields).
        if response.status != GoalStatus.STATUS_SUCCEEDED:
            self.get_logger().error(f'  Did not arrive (status {response.status})')
            return False
        self.get_logger().info(f'  Arrived in {response.result.elapsed:.1f} s')
        return True

    def run(self):
        flat = self.get_parameter('waypoints').value
        points = list(zip(flat[0::2], flat[1::2]))   # [(x1, y1), (x2, y2), ...]

        if not self.client.wait_for_server(timeout_sec=5.0):
            self.get_logger().error('No /go_to server. Is goto_server running?')
            return

        for i, (x, y) in enumerate(points, start=1):
            self.get_logger().info(f'Waypoint {i}/{len(points)}: ({x}, {y})')
            if not self.go_to(x, y):
                self.get_logger().error('Stopping the route here')
                return
        self.get_logger().info('Route complete')

    def cancel(self):
        """Ask the server to stop the current goal, if there is one."""
        if self.goal_handle is not None:
            self.get_logger().info('Canceling the current goal')
            future = self.goal_handle.cancel_goal_async()
            rclpy.spin_until_future_complete(self, future, timeout_sec=2.0)


def main():
    # Keep ROS running after Ctrl-C, so we can still send the cancel request.
    rclpy.init(signal_handler_options=SignalHandlerOptions.NO)
    node = WaypointClient()
    try:
        node.run()
    except KeyboardInterrupt:
        node.cancel()
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == '__main__':
    main()
