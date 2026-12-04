import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ERROR_CODES } from '../../src/constants/errors.js';
import { errorHandler, notFoundHandler } from '../../src/middlewares/errorHandler.js';
import { badRequest, conflict, forbidden, notFound, unauthorized, validationError } from '../../src/utils/AppError.js';

function createMockRes() {
  const res = {
    statusCode: null,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.payload = body;
      return this;
    },
  };
  return res;
}

describe('AppError & Error Handler Middleware', () => {
  it('builds operational AppError instances with expected HTTP status and codes', () => {
    assert.equal(badRequest('Bad').statusCode, 400);
    assert.equal(unauthorized().statusCode, 401);
    assert.equal(forbidden().statusCode, 403);
    assert.equal(notFound().statusCode, 404);
    assert.equal(conflict().statusCode, 409);
    assert.equal(validationError('Invalid', [{ field: 'email', message: 'Bad' }]).statusCode, 422);
  });

  it('maps Mongoose, Multer, JSON syntax, and 404 errors consistently', () => {
    const req = { requestId: 'req-1', method: 'POST', originalUrl: '/api/v1/test' };

    const mongooseValidation = {
      name: 'ValidationError',
      errors: { email: { path: 'email', message: 'Email is required' } },
    };
    const res1 = createMockRes();
    errorHandler(mongooseValidation, req, res1, () => {});
    assert.equal(res1.statusCode, 422);
    assert.equal(res1.payload.code, ERROR_CODES.VALIDATION_ERROR);
    assert.equal(res1.payload.errors[0].field, 'email');

    const dupErr = { code: 11000, keyPattern: { email: 1 } };
    const res2 = createMockRes();
    errorHandler(dupErr, req, res2, () => {});
    assert.equal(res2.statusCode, 409);
    assert.equal(res2.payload.code, ERROR_CODES.CONFLICT);

    const castErr = { name: 'CastError', path: 'groupId' };
    const res3 = createMockRes();
    errorHandler(castErr, req, res3, () => {});
    assert.equal(res3.statusCode, 400);
    assert.equal(res3.payload.code, ERROR_CODES.BAD_REQUEST);

    const multerSizeErr = { name: 'MulterError', code: 'LIMIT_FILE_SIZE' };
    const res4 = createMockRes();
    errorHandler(multerSizeErr, req, res4, () => {});
    assert.equal(res4.statusCode, 413);
    assert.equal(res4.payload.code, ERROR_CODES.PAYLOAD_TOO_LARGE);

    const syntaxErr = new SyntaxError('Unexpected token');
    syntaxErr.status = 400;
    syntaxErr.body = '{';
    const res5 = createMockRes();
    errorHandler(syntaxErr, req, res5, () => {});
    assert.equal(res5.statusCode, 400);

    let nfErr = null;
    notFoundHandler(req, {}, (err) => {
      nfErr = err;
    });
    assert.equal(nfErr.statusCode, 404);
    assert.equal(nfErr.code, ERROR_CODES.NOT_FOUND);
  });
});
