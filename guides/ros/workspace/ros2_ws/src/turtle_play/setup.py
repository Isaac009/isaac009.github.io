from setuptools import find_packages, setup
from glob import glob

package_name = 'turtle_play'

setup(
    name=package_name,
    version='0.0.0',
    packages=find_packages(exclude=['test']),
    data_files=[
        ('share/ament_index/resource_index/packages',
            ['resource/' + package_name]),
        ('share/' + package_name, ['package.xml']),
                ('share/' + package_name + '/launch', glob('launch/*.launch.py')),
        ('share/' + package_name + '/config', glob('config/*.yaml')),
    ],
    install_requires=['setuptools'],
    zip_safe=True,
    maintainer='ROS course contributors',
    maintainer_email='course@example.com',
    description='Turtlesim feedback control, TF following, and waypoint actions.',
    license='TODO: License declaration',
    extras_require={
        'test': [
            'pytest',
        ],
    },
    entry_points={
        'console_scripts': [
            'circle = turtle_play.circle:main',
            'go_to_goal = turtle_play.go_to_goal:main',
            'goto_server = turtle_play.goto_server:main',
            'waypoints = turtle_play.waypoints:main',
            'turtle_tf = turtle_play.turtle_tf:main',
            'follower = turtle_play.follower:main',
        ],
    },
)
