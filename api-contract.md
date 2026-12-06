# API contract

Base path: `/api`

## Implemented endpoint

### `GET /api/health`

Returns HTTP 200 when the Express process can serve requests.

```json
{
  "status": "ok",
  "service": "cybernex-ai-api"
}
```

Unknown routes return HTTP 404:

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Route not found"
  }
}
```

## Investigation inputs (planned, not implemented)

The product is intended to accept suspicious text messages, emails, URLs, and screenshots. No submission endpoint is currently exposed. Before adding one, define request schemas, response fields, evidence retention, upload size and media type limits, URL handling protections, analysis behavior, and failure modes. Do not treat a successful health response as evidence that investigation functionality exists.
