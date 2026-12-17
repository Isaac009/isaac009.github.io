"""A pretend robot base: obeys /cmd_vel and reports where its body and wheels are."""
import math

from geometry_msgs.msg import TransformStamped, Twist
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import JointState
from tf2_ros import TransformBroadcaster

WHEEL_RADIUS = 0.08       # these two must match the URDF
WHEEL_SEPARATION = 0.34
PERIOD = 1 / 30


class FakeBase(Node):
    def __init__(self):
        super().__init__('fake_base')
        self.x = self.y = self.theta = 0.0      # body pose in the odom frame
        self.left = self.right = 0.0            # wheel angles, in radians
        self.cmd = Twist()
        self.cmd_time = self.get_clock().now()

        self.create_subscription(Twist, '/cmd_vel', self.on_cmd, 10)
        self.joint_pub = self.create_publisher(JointState, '/joint_states', 10)
        self.broadcaster = TransformBroadcaster(self)
        self.create_timer(PERIOD, self.update)

    def on_cmd(self, msg):
        self.cmd = msg
        self.cmd_time = self.get_clock().now()

    def update(self):
        now = self.get_clock().now()

        # Safety: stop if no command has arrived for a second.
        if (now - self.cmd_time).nanoseconds > 1e9:
            self.cmd = Twist()
        v = self.cmd.linear.x
        w = self.cmd.angular.z

        # Move the body.
        self.x += v * math.cos(self.theta) * PERIOD
        self.y += v * math.sin(self.theta) * PERIOD
        self.theta += w * PERIOD

        # Turn the wheels. In a left turn the right wheel travels further.
        self.left += (v - w * WHEEL_SEPARATION / 2) / WHEEL_RADIUS * PERIOD
        self.right += (v + w * WHEEL_SEPARATION / 2) / WHEEL_RADIUS * PERIOD

        # Report the wheel angles. robot_state_publisher turns these into TF.
        joints = JointState()
        joints.header.stamp = now.to_msg()
        joints.name = ['left_wheel_joint', 'right_wheel_joint']
        joints.position = [self.left, self.right]
        self.joint_pub.publish(joints)

        # Report the body pose, just like turtle_tf did.
        t = TransformStamped()
        t.header.stamp = now.to_msg()
        t.header.frame_id = 'odom'
        t.child_frame_id = 'base_link'
        t.transform.translation.x = self.x
        t.transform.translation.y = self.y
        t.transform.rotation.z = math.sin(self.theta / 2)
        t.transform.rotation.w = math.cos(self.theta / 2)
        self.broadcaster.sendTransform(t)


def main():
    rclpy.init()
    node = FakeBase()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.try_shutdown()


if __name__ == '__main__':
    main()
