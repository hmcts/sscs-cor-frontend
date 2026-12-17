import * as cases from 'app/server/controllers/cases';
import * as Paths from 'app/server/paths';
import * as AppInsights from 'app/server/app-insights';
import { CaseService } from 'app/server/services/cases';
import express, { Router } from 'express';
import { expect, sinon } from 'test/chai-sinon';

import oralCases from '../../mock/tribunals/data/oral/activeAndDormantCases.json';
import { SinonStub } from 'sinon';
import { RequestPromise } from '../../../app/server/services/request-wrapper';
import { StatusCodes } from 'http-status-codes';
import { Logger } from '@hmcts/nodejs-logging';
import i18next from 'i18next';

describe('controllers/cases', function () {
  let req: any;
  let res: any;
  let caseService;
  let idamService;

  beforeEach(function () {
    req = {
      session: {
        appeal: {},
      },
      cookies: {},
    } as any;

    res = {
      render: sinon.stub(),
      send: sinon.stub(),
    };
    idamService = sinon.stub();

    sinon.stub(AppInsights, 'trackException');
    sinon.stub(AppInsights, 'trackEvent');
  });

  afterEach(function () {
    sinon.restore();
  });

  describe('setupCasesController', function () {
    let getStub: SinonStub = null;

    before(function () {
      getStub = sinon.stub();
      sinon.stub(express, 'Router').returns({
        get: getStub,
      } as Partial<Router> as Router);
    });

    afterEach(function () {
      sinon.resetHistory();
    });

    after(function () {
      sinon.restore();
    });

    it('should call Router', function () {
      cases.setupCasesController({});
      expect(getStub).to.have.been.calledWith(Paths.selectCase);
    });
  });

  describe('getCases', function () {
    beforeEach(function () {
      caseService = {
        getCasesForCitizen: () => ({ statusCode: StatusCodes.OK, body: [] }),
      };
    });

    it('should render cases page', async function () {
      req.session.cases = oralCases;
      const getCasesMiddleware = cases.getCases(caseService, idamService);

      await getCasesMiddleware(req, res);

      expect(res.render).to.have.been.calledOnce.calledWith('cases.njk');
    });

    it('should retrieve citizen cases', async function () {
      sinon.spy(caseService, 'getCasesForCitizen');
      req.session.cases = [];
      req.session.idamEmail = 'idam@email.com';
      const getCasesMiddleware = cases.getCases(caseService, idamService);

      await getCasesMiddleware(req, res);

      expect(caseService.getCasesForCitizen).to.have.been.calledOnce.calledWith(
        'idam@email.com',
        undefined,
        req
      );
    });

    it('should render the error page and log the tya and idam user id when no case is found', async function () {
      i18next.language = 'en';
      const loggerInfoStub = sinon.stub(Logger.getLogger('login.js'), 'info');
      caseService.getCasesForCitizen = sinon
        .stub()
        .resolves({ statusCode: StatusCodes.NOT_FOUND, body: 'not found' });
      idamService = {
        getRegisterUrl: sinon.stub().returns('http://localhost/register'),
      };
      req.session.tya = 'tya-number';
      req.session.idamUserId = 'idam-user-id';
      const getCasesMiddleware = cases.getCases(caseService, idamService);

      await getCasesMiddleware(req, res);

      expect(res.render).to.have.been.calledOnce.calledWith(
        'errors/error.njk',
        sinon.match.has(
          'header',
          'There is no benefit appeal associated with this email address'
        )
      );
      expect(loggerInfoStub).to.have.been.calledOnceWithExactly(
        'Cannot find any case for tya [tya-number], idam user id [idam-user-id]'
      );
      expect(req.session.cases).to.equal(undefined);
    });

    it('should throw the response body when the case lookup fails with an unhandled status', async function () {
      caseService.getCasesForCitizen = sinon.stub().resolves({
        statusCode: StatusCodes.INTERNAL_SERVER_ERROR,
        body: 'case lookup failed',
      });
      const getCasesMiddleware = cases.getCases(caseService, idamService);

      await expect(getCasesMiddleware(req, res)).to.be.rejectedWith(
        'case lookup failed'
      );
      expect(res.render).to.not.have.been.called;
      expect(req.session.cases).to.equal(undefined);
    });

    it('should throw error if no sessions', async function () {
      req.session = null;
      const getCasesMiddleware = cases.getCases(caseService, idamService);
      await getCasesMiddleware(req, res);

      const error = new Error('Unable to retrieve session from session store');
      expect(AppInsights.trackException).to.have.been.calledOnce.calledWith(
        sinon.match.has('message', error.message)
      );
      expect(AppInsights.trackEvent).to.have.been.calledOnce;
    });
  });

  describe('caseService api calls', function () {
    let rpStub: sinon.SinonStub;

    beforeEach(function () {
      caseService = new CaseService('apiUrl');
      rpStub = sinon.stub(RequestPromise, 'request');
    });

    afterEach(function () {
      rpStub.restore();
    });

    it('getOnlineHearing', async function () {
      const expectedRsp = { data: 'getOnlineHearing response' };
      rpStub.resolves(expectedRsp);

      const actualRsp = await caseService.getOnlineHearing('email', req);

      expect(rpStub).to.have.been.calledOnce;
      expect(actualRsp).to.deep.equal(expectedRsp);
    });

    it('getCasesForCitizen', async function () {
      const expectedRsp = { cases: [{ data: 'getCasesForCitizen response' }] };
      rpStub.resolves(expectedRsp);

      const actualRsp = await caseService.getCasesForCitizen(
        'email',
        'tya',
        req
      );

      expect(rpStub).to.have.been.calledOnce;
      expect(actualRsp).to.deep.equal(expectedRsp);
    });

    it('assignOnlineHearingsToCitizen', async function () {
      const expectedRsp = { data: 'assign case response' };
      rpStub.resolves(expectedRsp);

      const actualRsp = await caseService.assignOnlineHearingsToCitizen(
        'email',
        'tya',
        'postcode',
        'ibcaReference',
        req
      );

      // Assert
      expect(rpStub).to.have.been.calledOnce;
      expect(actualRsp).to.deep.equal(expectedRsp);
    });
  });
});
