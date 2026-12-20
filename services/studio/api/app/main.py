from fastapi import Depends, FastAPI

from .workspace import CurrentWorkspace, get_current_workspace

app = FastAPI(
    title="AgenticEd Studio API",
    version="0.1.0",
    description="Independent backend for AgenticEd AI Studio.",
)


@app.get("/v1/health")
def health_check():
    return {
        "status": "ok",
        "service": "agenticed-studio-api",
        "version": "0.1.0",
    }


@app.get("/v1/workspace", response_model=CurrentWorkspace)
async def read_current_workspace(
    workspace: CurrentWorkspace = Depends(get_current_workspace),
) -> CurrentWorkspace:
    return workspace


from uuid import UUID

from fastapi import HTTPException, Query, Response

from .database import DatabaseUnavailable
from .experiment_execution import (
    ExperimentRejected,
    ExperimentUnavailable,
)
from .run_schemas import CreateSavedRun, SavedRun, SavedRunList
from .saved_runs import (
    create_saved_run,
    list_saved_runs,
    get_saved_run,
    delete_saved_run,
)


@app.post("/v1/runs", response_model=SavedRun, status_code=201)
def create_run(
    request: CreateSavedRun,
    workspace: CurrentWorkspace = Depends(get_current_workspace),
) -> SavedRun:
    try:
        return create_saved_run(workspace.workspace_id, request)

    except ExperimentRejected:
        raise HTTPException(
            status_code=422,
            detail="Invalid experiment parameters.",
        ) from None

    except ExperimentUnavailable:
        raise HTTPException(
            status_code=503,
            detail="Experiment execution unavailable.",
        ) from None

    except DatabaseUnavailable:
        raise HTTPException(
            status_code=503,
            detail="Saved-run service unavailable.",
        ) from None


@app.get("/v1/runs", response_model=SavedRunList)
def read_runs(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0, le=10000),
    workspace: CurrentWorkspace = Depends(get_current_workspace),
) -> SavedRunList:
    try:
        return list_saved_runs(
            workspace.workspace_id,
            limit,
            offset,
        )

    except DatabaseUnavailable:
        raise HTTPException(
            status_code=503,
            detail="Saved-run service unavailable.",
        ) from None


@app.get("/v1/runs/{run_id}", response_model=SavedRun)
def read_run(
    run_id: UUID,
    workspace: CurrentWorkspace = Depends(get_current_workspace),
) -> SavedRun:
    try:
        run = get_saved_run(workspace.workspace_id, run_id)

    except DatabaseUnavailable:
        raise HTTPException(
            status_code=503,
            detail="Saved-run service unavailable.",
        ) from None

    if run is None:
        raise HTTPException(
            status_code=404,
            detail="Saved run not found.",
        )

    return run


@app.delete("/v1/runs/{run_id}", status_code=204)
def remove_run(
    run_id: UUID,
    workspace: CurrentWorkspace = Depends(get_current_workspace),
) -> Response:
    try:
        deleted = delete_saved_run(
            workspace.workspace_id,
            run_id,
        )

    except DatabaseUnavailable:
        raise HTTPException(
            status_code=503,
            detail="Saved-run service unavailable.",
        ) from None

    if not deleted:
        raise HTTPException(
            status_code=404,
            detail="Saved run not found.",
        )

    return Response(status_code=204)


from .request_limits import SavedRunBodyLimitMiddleware

app.add_middleware(SavedRunBodyLimitMiddleware)

from .gateway_api import router as gateway_router
from .gateway_request_limits import GatewayBodyLimitMiddleware

app.include_router(gateway_router)
app.add_middleware(GatewayBodyLimitMiddleware)
