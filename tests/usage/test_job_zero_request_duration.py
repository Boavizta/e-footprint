from comprehension_harness.python.declare import reproduces
from efootprint.abstract_modeling_classes.source_objects import SourceValue
from efootprint.constants.units import u
from efootprint.core.hardware.gpu_server import GPUServer
from efootprint.core.hardware.server import Server
from efootprint.core.hardware.storage import Storage
from efootprint.core.usage.job import GPUJob, Job


def _refusal(action) -> str:
    try:
        action()
    except ValueError as error:
        return "refused, naming request_duration" if "request_duration" in str(error) else f"refused: {error}"
    return "accepted"


@reproduces("bug-fixes-2026-11#zero-duration-refused: a zero request duration is refused at construction and on a "
            "live edit, naming the input")
def test_a_zero_request_duration_is_refused_at_input():
    zero = lambda: SourceValue(0 * u.s)
    server = Server.from_defaults("Server", storage=Storage.from_defaults("Storage"))
    gpu_server = GPUServer.from_defaults("GPU server", storage=Storage.from_defaults("GPU storage"))
    live_job = Job.from_defaults("Live job", server=server)

    def edit_live_job():
        live_job.request_duration = zero()

    seen = {
        "Job built with 0 s": _refusal(lambda: Job.from_defaults("Job", server=server, request_duration=zero())),
        "GPUJob built with 0 s": _refusal(
            lambda: GPUJob.from_defaults("GPU job", server=gpu_server, request_duration=zero())),
        "live Job edited to 0 s": _refusal(edit_live_job),
    }
    seen["live Job keeps its duration"] = f"{live_job.request_duration.value:~P}"

    assert seen == {"Job built with 0 s": "refused, naming request_duration",
                    "GPUJob built with 0 s": "refused, naming request_duration",
                    "live Job edited to 0 s": "refused, naming request_duration",
                    "live Job keeps its duration": "1.0 s"}
