import json
import socket

from ..exceptions import WorkoutAIJSONError, WorkoutAIProviderError


def request_workout(data, socket_path, timeout):
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as client:
            client.settimeout(timeout)
            client.connect(socket_path)
            client.sendall(json.dumps(data).encode() + b"\n")
            with client.makefile("rb") as stream:
                reply = json.loads(stream.readline(131072))
    except (OSError, ValueError) as exc:
        raise WorkoutAIProviderError("Workout generation is temporarily unavailable.") from exc
    if reply.get("busy"):
        raise WorkoutAIProviderError("The workout generator is busy. Try again shortly.")
    if not isinstance(reply.get("plan"), dict):
        raise WorkoutAIJSONError("The workout generator could not complete this plan.")
    return reply["plan"]
