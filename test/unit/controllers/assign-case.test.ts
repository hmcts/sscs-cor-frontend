import { getIndex, postIndex } from 'app/server/controllers/assign-case';
import { expect, sinon } from '../../chai-sinon';
import { StatusCodes } from 'http-status-codes';
import { CaseService } from 'app/server/services/cases';
import { TrackYourApealService } from 'app/server/services/tyaService';
import content from 'app/common/locale/content.json';
import i18next from 'i18next';
import { Logger } from '@hmcts/nodejs-logging';
import { SinonStub } from 'sinon';
import * as AppInsights from 'app/server/app-insights';

describe('controllers/assign-case.js', function () {
  let req;
  let res;
  let loggerInfoStub: SinonStub;
  let loggerErrorStub: SinonStub;
  let trackTraceStub: SinonStub;

  beforeEach(function () {
    i18next.language = 'en';
    res = {
      render: sinon.spy(),
      redirect: sinon.spy(),
    } as any;
    const logger = Logger.getLogger('login.js');
    loggerInfoStub = sinon.stub(logger, 'info');
    loggerErrorStub = sinon.stub(logger, 'error');
    trackTraceStub = sinon.stub(AppInsights, 'trackTrace');
  });

  afterEach(function () {
    sinon.restore();
  });

  describe('getIndex', function () {
    it('should render assign-case page', function () {
      req = {
        query: {},
      } as any;

      getIndex(req, res);
      expect(res.render).to.have.been.calledOnce.calledWith(
        'assign-case/index.njk',
        {}
      );
    });
  });

  describe('postIndex', function () {
    const idamEmail = 'someEmail@example.com';
    const tya = 'some-tya-number';
    const idamUserId = 'idam-user-id';
    const caseId = 'caseId';
    let onlineHearing;
    let appeal;
    let caseService: CaseService = null;
    let trackYourAppealService: TrackYourApealService;
    let underTest;

    describe('post with valid data', function () {
      beforeEach(function () {
        onlineHearing = {
          hearingId: 'hearingId',
          case_id: caseId,
        };
        appeal = {
          hearingType: 'paper',
        };

        caseService = {
          assignOnlineHearingsToCitizen: sinon.stub().resolves({
            statusCode: StatusCodes.OK,
            body: onlineHearing,
          }),
        } as any;
        trackYourAppealService = {
          getAppeal: sinon.stub().resolves({
            statusCode: StatusCodes.OK,
            appeal,
          }),
        } as any;
      });

      describe('with valid postcode', function () {
        const appealType = 'otherBenefits';
        const postcode = 'cm11 1ab';
        let ibcaReference;

        beforeEach(function () {
          req = {
            session: { idamEmail, idamUserId, tya },
            body: { appealType, postcode },
          } as any;

          underTest = postIndex(caseService, trackYourAppealService);
        });

        it('assigns user to case', async function () {
          await underTest(req, res);

          expect(
            caseService.assignOnlineHearingsToCitizen
          ).to.have.been.calledOnce.calledWith(
            idamEmail,
            tya,
            postcode,
            ibcaReference,
            req
          );
        });

        it('gets appeal', async function () {
          await underTest(req, res);

          expect(
            trackYourAppealService.getAppeal
          ).to.have.been.calledOnce.calledWith(caseId, req);
        });

        it('redirects to task-list', async function () {
          await underTest(req, res);

          expect(res.redirect).to.have.been.calledOnce.calledWith('/status');
        });

        it('sets hearing in session', async function () {
          await underTest(req, res);

          expect(req.session.case).to.be.eql(onlineHearing);
        });

        it('sets appeal in session', async function () {
          await underTest(req, res);

          expect(req.session.appeal).to.be.eql(appeal);
        });

        it('logs the assignment', async function () {
          await underTest(req, res);

          expect(loggerInfoStub).to.have.been.calledOnceWithExactly(
            'Assigned some-tya-number, idam user id [idam-user-id]'
          );
        });

        it('traces the case search with the tya', async function () {
          await underTest(req, res);

          expect(trackTraceStub).to.have.been.calledOnceWithExactly(
            'assign-case: Finding case to assign for tya [some-tya-number], idam user id [idam-user-id]'
          );
        });
      });

      // eslint-disable-next-line mocha/no-setup-in-describe
      ['a01b45', 'a11i22', 'a11l22', 'ABCDEF', '123456', 'abcdef'].forEach(
        (ibcaReference) => {
          describe(`with valid ibcaReference ${ibcaReference}`, function () {
            const appealType = 'ibca';
            let postcode;

            beforeEach(function () {
              req = {
                session: { idamEmail, idamUserId, tya },
                body: { appealType, ibcaReference },
              } as any;

              underTest = postIndex(caseService, trackYourAppealService);
            });

            it('assigns user to case', async function () {
              await underTest(req, res);

              expect(
                caseService.assignOnlineHearingsToCitizen
              ).to.have.been.calledOnce.calledWith(
                idamEmail,
                tya,
                postcode,
                ibcaReference,
                req
              );
            });

            it('gets appeal', async function () {
              await underTest(req, res);

              expect(
                trackYourAppealService.getAppeal
              ).to.have.been.calledOnce.calledWith(caseId, req);
            });

            it('redirects to task-list', async function () {
              await underTest(req, res);

              expect(res.redirect).to.have.been.calledOnce.calledWith(
                '/status'
              );
            });

            it('sets hearing in session', async function () {
              await underTest(req, res);

              expect(req.session.case).to.be.eql(onlineHearing);
            });

            it('sets appeal in session', async function () {
              await underTest(req, res);

              expect(req.session.appeal).to.be.eql(appeal);
            });
          });
        }
      );
    });

    describe('post with missing data', function () {
      beforeEach(function () {
        req = {
          session: { idamEmail, idamUserId, tya },
        } as any;

        underTest = postIndex(caseService, trackYourAppealService);
      });

      it('missing appealType', async function () {
        const appealType = null;
        const postcode = '';
        req.body = { appealType, postcode };
        const error = {
          msg: content.en.assignCase.errors.missing.appealType,
          code: 'missing-appealType',
        };
        await underTest(req, res);

        expect(res.render).to.have.been.calledOnce.calledWith(
          'assign-case/index.njk',
          { error, ...req.body }
        );
      });

      it('missing postcode', async function () {
        const appealType = 'otherBenefits';
        const postcode = '';
        req.body = { appealType, postcode };
        const error = {
          msg: content.en.assignCase.errors.missing.postcode,
          code: 'missing-postcode',
        };
        await underTest(req, res);

        expect(res.render).to.have.been.calledOnce.calledWith(
          'assign-case/index.njk',
          { error, ...req.body }
        );
      });

      it('missing ibcaReference', async function () {
        const appealType = 'ibca';
        const postcode = '';
        req.body = { appealType, postcode };
        const error = {
          msg: content.en.assignCase.errors.missing.ibcaReference,
          code: 'missing-ibcaReference',
        };
        await underTest(req, res);

        expect(res.render).to.have.been.calledOnce.calledWith(
          'assign-case/index.njk',
          { error, ...req.body }
        );
      });
    });

    describe('post with invalid data', function () {
      beforeEach(function () {
        req = {
          session: { idamEmail, idamUserId, tya },
        } as any;

        underTest = postIndex(caseService, trackYourAppealService);
      });

      it('invalid postcode', async function () {
        const appealType = 'otherBenefits';
        const postcode = 'invalid';
        req.body = { appealType, postcode };
        const error = {
          msg: content.en.assignCase.errors.invalid.postcode,
          code: 'invalid-postcode',
        };

        await underTest(req, res);

        expect(res.render).to.have.been.calledOnce.calledWith(
          'assign-case/index.njk',
          { error, ...req.body }
        );
        expect(loggerErrorStub).to.have.been.calledOnceWithExactly(
          'invalid-postcode | TYA: some-tya-number, idam user id [idam-user-id]'
        );
      });

      it('invalid ibcaReference', async function () {
        const appealType = 'ibca';

        for (const ibcaReference of [
          'A1211',
          'A11A12AA',
          'A12b-2',
          'A 2012',
          'ABC/EF',
          '12345!',
        ]) {
          req.body = { appealType, ibcaReference };
          const error = {
            msg: content.en.assignCase.errors.invalid.ibcaReference,
            code: 'invalid-ibcaReference',
          };

          await underTest(req, res);

          expect(res.render).to.have.been.calledWith('assign-case/index.njk', {
            error,
            ...req.body,
          });
        }
      });
    });

    describe('post with missing tya', function () {
      beforeEach(function () {
        req = {
          session: { idamEmail, idamUserId },
        } as any;

        underTest = postIndex(caseService, trackYourAppealService);
      });

      it('redirects to task-list', async function () {
        const appealType = 'otherBenefits';
        const postcode = 'TS1 1ST';
        req.body = { appealType, postcode };
        const error = {
          msg: content.en.assignCase.errors.missing.tya,
          code: 'tyaNotProvided',
        };

        await underTest(req, res);

        expect(res.render).to.have.been.calledOnce.calledWith(
          'assign-case/index.njk',
          { error, ...req.body }
        );
      });
    });

    describe('no matching data', function () {
      beforeEach(function () {
        caseService = {
          assignOnlineHearingsToCitizen: sinon.stub().resolves({
            statusCode: StatusCodes.BAD_REQUEST,
            body: {},
          }),
        } as any;
        req = {
          session: { idamEmail, idamUserId, tya },
        } as any;

        underTest = postIndex(caseService, trackYourAppealService);
      });

      it('no matching postcode', async function () {
        const appealType = 'otherBenefits';
        const postcode = 'TS1 1ST';
        req.body = { appealType, postcode };
        const error = {
          msg: content.en.assignCase.errors.invalid.postcode,
          code: 'no-matching-record',
        };

        await underTest(req, res);

        expect(res.render).to.have.been.calledOnce.calledWith(
          'assign-case/index.njk',
          { error, ...req.body }
        );

        expect(trackTraceStub).to.have.been.calledTwice;
        expect(trackTraceStub.secondCall).to.have.been.calledWithExactly(
          'assign-case: Failed finding case to assign for tya [some-tya-number], idam user id [idam-user-id]'
        );
      });

      it('no matching ibcaReference', async function () {
        const appealType = 'ibca';
        const ibcaReference = 'T12S33';
        req.body = { appealType, ibcaReference };
        const error = {
          msg: content.en.assignCase.errors.invalid.ibcaReference,
          code: 'no-matching-record',
        };

        await underTest(req, res);

        expect(res.render).to.have.been.calledOnce.calledWith(
          'assign-case/index.njk',
          { error, ...req.body }
        );
      });
    });
  });
});
