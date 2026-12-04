# Error Handling Standard

All backend API errors flow through `AppError` (`backend/src/utils/AppError.js`) and the centralized Express error middleware (`backend/src/middlewares/errorHandler.js`).

## Standard Error Response Shape
```json
{
  "success": false,
  "message": "Human-readable error summary",
  "code": "MACHINE_READABLE_CODE",
  "errors": [
    {
      "field": "email",
      "message": "Enter a valid campus email address."
    }
  ]
}
```
- `errors` is optional (omitted or `[]` when not field-specific).

## Standard Error Codes & HTTP Statuses
| HTTP Status | Code | When Used |
| --- | --- | --- |
| `400` | `BAD_REQUEST` | Malformed ID, invalid JSON, invalid query params |
| `401` | `UNAUTHORIZED` | Missing, expired, or invalid JWT / invalid login credentials |
| `403` | `FORBIDDEN` | Insufficient role (`admin` required), non-member, non-owner, or suspended account |
| `404` | `NOT_FOUND` | Missing route or inaccessible/non-existent resource |
| `409` | `CONFLICT` | Duplicate email, ownership transfer required before leaving/deletion |
| `413` | `PAYLOAD_TOO_LARGE` | Uploaded file exceeds 10 MB |
| `422` | `VALIDATION_ERROR` | Schema/field validation failure |
| `429` | `RATE_LIMIT_EXCEEDED` | Too many auth or API requests |
| `500` | `INTERNAL_ERROR` | Unexpected unhandled server error (no stack trace in production) |

## Mongoose / Multer Error Mapping
- Mongoose `ValidationError` -> `422 VALIDATION_ERROR`
- Mongoose duplicate key (`code: 11000`) -> `409 CONFLICT`
- Mongoose `CastError` (`ObjectId`) -> `400 BAD_REQUEST`
- Multer `LIMIT_FILE_SIZE` -> `413 PAYLOAD_TOO_LARGE`
- Multer invalid file filter -> `422 VALIDATION_ERROR`
