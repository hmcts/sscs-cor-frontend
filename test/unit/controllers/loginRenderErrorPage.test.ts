import { IdamService } from 'app/server/services/idam';

import { renderErrorPage } from 'app/server/controllers/login';
import { NextFunction, Request, Response } from 'express';
import {
  CONFLICT,
  INTERNAL_SERVER_ERROR,
  NOT_FOUND,
  UNPROCESSABLE_ENTITY,
} from 'http-status-codes';
import { Session, SessionData } from 'express-session';
import { expect, sinon } from 'test/chai-sinon';

import i18next from 'i18next';
import { Logger } from '@hmcts/nodejs-logging';

describe('controllers/login renderErrorPage', function () {
  let req: Request = null;
  const res: Response = {} as Response;
  let next: NextFunction = null;
  let loggerInfoStub: sinon.SinonStub = null;
  const session: Session = {
    cookie: undefined,
    language: 'en',
    tya: 'tya-number',
    idamUserId: 'idam-user-id',
  } as SessionData as Session;

  const appPort = 123;
  const idamService: IdamService = new IdamService(
    'test.com',
    appPort,
    'testsecret'
  );

  const body = 'this is a test error';

  beforeEach(function () {
    req = {
      session,
      query: { redirectUrl: '', tya: 'tya-number' },
      cookies: {},
      protocol: 'http',
      hostname: 'localhost',
    } as Partial<Request> as Request;
    res.render = sinon.stub();
    next = sinon.stub().resolves();
    loggerInfoStub = sinon.stub(Logger.getLogger('login.js'), 'info');
  });

  afterEach(function () {
    loggerInfoStub.restore();
  });

  it('NOT_FOUND', function () {
    i18next.language = 'en';
    renderErrorPage(NOT_FOUND, body, idamService, req, res);
    expect(res.render).to.have.been.calledOnce.calledWith('errors/error.njk', {
      header: 'There is no benefit appeal associated with this email address',
      messages: [
        'Either you have changed your email address or you do not have an active benefit appeal.',
        'If you have changed your email address then you need to create a new account using your new email address:',
        "<a class='govuk-link' href='http://localhost:123/register'>http://localhost:123/register</a>'",
      ],
    });
    expect(loggerInfoStub).to.have.been.calledOnceWithExactly(
      'Cannot find any case for tya [tya-number], idam user id [idam-user-id]'
    );
  });

  it('UNPROCESSABLE_ENTITY', function () {
    i18next.language = 'en';
    renderErrorPage(UNPROCESSABLE_ENTITY, body, idamService, req, res);
    expect(res.render).to.have.been.calledOnce.calledWith('errors/error.njk', {
      header: 'There is a technical problem with your account',
      messages: [
        'There is a technical problem with the account you are using to access your benefit appeal.',
        'Please email <a href="mailto:{{ i18n.contactEmail }}">{{ i18n.contactEmail }}</a> and we will resolve it for you. Include your appeal reference number and name.',
        'We apologise for any inconvenience.',
      ],
    });
    expect(loggerInfoStub).to.have.been.calledOnceWithExactly(
      'Found multiple appeals for tya [tya-number], idam user id [idam-user-id]'
    );
  });

  it('CONFLICT', function () {
    i18next.language = 'en';
    renderErrorPage(CONFLICT, body, idamService, req, res);
    expect(res.render).to.have.been.calledOnce.calledWith('errors/error.njk', {
      header: 'You cannot access this service',
      messages: [
        'Please check any emails or letters you have received about your benefit appeal if you would like an update.',
      ],
    });
    expect(loggerInfoStub).to.have.been.calledOnceWithExactly(
      'Found a non cor appeal for tya [tya-number], idam user id [idam-user-id]'
    );
  });

  it('NOT_FOUND without a tya in the session logs the idam user id', function () {
    i18next.language = 'en';
    const sessionWithoutTya: Session = {
      cookie: undefined,
      language: 'en',
      idamUserId: 'idam-user-id',
    } as SessionData as Session;
    req.session = sessionWithoutTya;
    renderErrorPage(NOT_FOUND, body, idamService, req, res);
    expect(loggerInfoStub).to.have.been.calledOnceWithExactly(
      'Cannot find any case for tya [undefined], idam user id [idam-user-id]'
    );
  });

  it('other error', function () {
    i18next.language = 'en';

    expect(function () {
      renderErrorPage(INTERNAL_SERVER_ERROR, body, idamService, req, res);
    }).to.throw(body);
  });

  it('other error with an object body throws an error with a string message', function () {
    i18next.language = 'en';
    const objectBody = { status: 500, error: 'Internal Server Error' };

    let thrown: Error = null;
    try {
      renderErrorPage(
        INTERNAL_SERVER_ERROR,
        objectBody as unknown as string,
        idamService,
        req,
        res
      );
    } catch (error) {
      thrown = error as Error;
    }

    expect(thrown).to.be.instanceOf(Error);
    expect(thrown.message).to.be.a('string');
    expect(thrown.message).to.equal(JSON.stringify(objectBody));
  });
});
