"""Publishes a greeting on the `chatter` topic at a configurable rate."""
import rclpy
from rclpy.node import Node
from std_msgs.msg import String
from std_srvs.srv import Trigger


class Talker(Node):
    def __init__(self):
        super().__init__('talker')
        # A parameter: change it at launch or live with `ros2 param set /talker rate_hz 5.0`.
        self.declare_parameter('rate_hz', 2.0)
        rate = self.get_parameter('rate_hz').value

        self.pub = self.create_publisher(String, 'chatter', 10)  # 10 = queue depth
        self.count = 0
        self.timer = self.create_timer(1.0 / rate, self.tick)
        self.add_on_set_parameters_callback(self.on_params)

        # A service: a request/response call, unlike a topic's one-way stream.
        # '~/reset' is a private name, which expands to /talker/reset, so the
        # service is clearly scoped to this node.
        self.create_service(Trigger, '~/reset', self.on_reset)

    def on_reset(self, request, response):
        # Trigger's request is empty; we fill in the response and return it.
        # The caller waits until this returns, so keep service callbacks short.
        old = self.count
        self.count = 0
        response.success = True
        response.message = f'count reset from {old} to 0'
        self.get_logger().info(response.message)
        return response

    def tick(self):
        msg = String(data=f'hello {self.count}')
        self.pub.publish(msg)
        self.get_logger().info(f'Published: "{msg.data}"')
        self.count += 1

    def on_params(self, params):
        from rcl_interfaces.msg import SetParametersResult
        for p in params:
            if p.name == 'rate_hz' and p.value > 0:
                self.timer.cancel()
                self.timer = self.create_timer(1.0 / p.value, self.tick)
                self.get_logger().info(f'rate_hz -> {p.value}')
        return SetParametersResult(successful=True)


def main():
    rclpy.init()
    node = Talker()
    try:
        rclpy.spin(node)  # hand control to ROS's event loop
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == '__main__':
    main()
