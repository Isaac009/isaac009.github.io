import os
from glob import glob

from setuptools import find_packages, setup

package_name = 'hello_ros'

setup(
    name=package_name,
    version='0.1.0',
    packages=find_packages(exclude=['test']),
    data_files=[
        # Registers the package with ROS so `ros2 run/launch` can find it.
        ('share/ament_index/resource_index/packages', ['resource/' + package_name]),
        ('share/' + package_name, ['package.xml']),
        (os.path.join('share', package_name, 'launch'), glob('launch/*.launch.py')),
    ],
    install_requires=['setuptools'],
    zip_safe=True,
    maintainer='ROS course contributors',
    maintainer_email='course@example.com',
    description='First ROS 2 package: a talker/listener pair over a topic.',
    license='Apache-2.0',
    # Each entry becomes an executable for `ros2 run hello_ros <name>`.
    entry_points={
        'console_scripts': [
            'talker = hello_ros.talker:main',
            'listener = hello_ros.listener:main',
            'shouter = hello_ros.shouter:main',
        ],
    },
)
