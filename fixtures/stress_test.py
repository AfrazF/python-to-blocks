from pybricks.hubs import PrimeHub
from pybricks.parameters import Color, Port
from pybricks.pupdevices import ColorSensor, Motor
from pybricks.robotics import DriveBase
from pybricks.tools import wait

# This long comment should wrap into several readable lines instead of stretching across the entire workspace.
hub = PrimeHub()
left_motor = Motor(Port.A)
right_motor = Motor(Port.B)
line_left = ColorSensor(Port.C)
line_right = ColorSensor(Port.D)

CURRENT_AXLE_TRACK = 144.0
robot = DriveBase(left_motor, right_motor, 56.4, CURRENT_AXLE_TRACK)
THRESHOLD = 35

line_left.color()
line_left.reflection()

if line_left.color() == Color.BLACK:
    wait(10)

while line_left.reflection() < THRESHOLD:
    robot.drive(100, 25)
    wait(10)

while (
    line_left.reflection() < THRESHOLD
    or line_right.reflection() < THRESHOLD
):
    if (
        line_left.reflection() < THRESHOLD
        and line_right.reflection() >= THRESHOLD
    ):
        robot.drive(60, -20)
    elif (
        line_right.reflection() < THRESHOLD
        and line_left.reflection() >= THRESHOLD
    ):
        robot.drive(60, 20)
    else:
        robot.drive(0, 0)
    wait(10)


def inspect_values(values):
    pass


inspect_values([[1.0, 2.0], [3.0, 4.0]])
inspect_values(CURRENT_AXLE_TRACK / 56.4)
