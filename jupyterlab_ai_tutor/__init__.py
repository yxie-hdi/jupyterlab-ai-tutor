"""JupyterLab AI Tutor MVP package."""

__version__ = "0.1.0"


def _jupyter_server_extension_points():
    return [{"module": "jupyterlab_ai_tutor"}]


def _load_jupyter_server_extension(server_app):
    from .handlers import setup_handlers

    setup_handlers(server_app)
