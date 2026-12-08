import {
  answerValidation,
  loginEmailAddressValidation,
  newHearingAcceptedValidation,
  hearingWhyValidation,
  uploadDescriptionValidation,
  getCasesByNameAndRow,
  getMaskedEmail,
  getMaskedPostcode,
} from 'app/server/utils/fieldValidation';

import i18next from 'i18next';
import { expect } from 'test/chai-sinon';
import content from 'app/common/locale/content.json';

describe('utils/fieldValidation.js', function () {
  describe('answerValidation on submit', function () {
    it('returns the error message if answer is empty', function () {
      expect(answerValidation('', { body: { submit: true } })).to.equal(
        content.en.question.textareaField.error.empty
      );
    });

    it('returns the error message if answer does not meet permitted characters', function () {
      expect(answerValidation('$', { body: { submit: true } })).to.equal(
        content.en.question.textareaField.error.regex
      );
    });

    it('returns the error message if answer contains script characters', function () {
      expect(
        answerValidation(
          'hello <script>alert("This is an XSS alert")</script>',
          { body: { submit: true } }
        )
      ).to.equal(content.en.question.textareaField.error.regex);
    });

    it('returns the error message if answer contains invalid special characters', function () {
      expect(answerValidation('$ ^ { }', { body: { submit: true } })).to.equal(
        content.en.question.textareaField.error.regex
      );
    });

    it('returns false if answer is valid', function () {
      expect(
        answerValidation('Valid answer', { body: { submit: true } })
      ).to.equal(false);
    });

    it('returns false if answer contains valid special characters', function () {
      expect(
        answerValidation('special characters: ?![@]()/£_+-%&;', {
          body: { submit: true },
        })
      ).to.equal(false);
    });
  });

  describe('answerValidation on save', function () {
    it('returns the error message if answer is empty', function () {
      expect(answerValidation('', { body: { submit: false } })).to.equal(
        content.en.question.textareaField.errorOnSave.empty
      );
    });

    it('returns false if answer is valid', function () {
      expect(
        answerValidation('Valid answer', { body: { submit: false } })
      ).to.equal(false);
    });
  });

  describe('hearingWhyValidation', function () {
    it('returns false if answer is valid', function () {
      expect(hearingWhyValidation('Valid answer')).to.equal(false);
    });
  });

  describe('uploadDescriptionValidation', function () {
    it('returns false if answer is valid', function () {
      expect(uploadDescriptionValidation('Valid answer')).to.equal(false);
    });

    it('returns the error message if description is empty', function () {
      expect(uploadDescriptionValidation('')).to.equal(
        content.en.additionalEvidence.evidenceUpload.error.emptyDescription
      );
    });

    it('returns the error message if description has script chars', function () {
      expect(
        uploadDescriptionValidation(
          '<<sc<<script>script>alert("This is an XSS alert")<</scr<</script>/script>'
        )
      ).to.equal(content.en.additionalEvidence.evidenceUpload.error.regex);
    });

    it('returns the error message if description has invalid chars', function () {
      expect(uploadDescriptionValidation('$ ^ @ { }')).to.equal(
        content.en.additionalEvidence.evidenceUpload.error.regex
      );
    });
  });

  describe('loginEmailAddressValidation', function () {
    it('returns the error message if answer is empty', function () {
      expect(loginEmailAddressValidation('')).to.equal(
        content.en.login.emailAddress.error.empty
      );
    });

    it('returns the error message if answer is not an email', function () {
      expect(loginEmailAddressValidation('not.an.email')).to.equal(
        content.en.login.emailAddress.error.format
      );
    });

    it('returns false if answer is valid', function () {
      expect(loginEmailAddressValidation('test@example.com')).to.equal(false);
    });
  });

  describe('newHearingAcceptedValidation', function () {
    it('returns false if answer is yes', function () {
      expect(newHearingAcceptedValidation('yes')).to.be.false;
    });

    it('returns false if answer is no', function () {
      expect(newHearingAcceptedValidation('no')).to.be.false;
    });

    it('returns empty error message is answer is anything else', function () {
      expect(newHearingAcceptedValidation('not valid')).to.equal(
        content.en.hearingConfirm.error.text
      );
    });

    it('returns empty error message is answer is missing', function () {
      expect(newHearingAcceptedValidation(undefined)).to.equal(
        content.en.hearingConfirm.error.text
      );
    });
  });

  describe('getMaskedEmail', function () {
    it('returns the email as-is if email is empty', function () {
      expect(getMaskedEmail('')).to.equal('');
    });

    it('returns the email as-is if email is null or undefined', function () {
      expect(getMaskedEmail(null as any)).to.equal(null);
      expect(getMaskedEmail(undefined as any)).to.equal(undefined);
    });

    it('masks email when @ index is greater than 3', function () {
      expect(getMaskedEmail('johnsmith@example.com')).to.equal('joh***@ex***');
    });

    it('masks email with short local part when @ index is 3 or less', function () {
      expect(getMaskedEmail('abc@example.com')).to.equal('abc***@ex***');
    });

    it('masks email with very short local part', function () {
      expect(getMaskedEmail('a@example.com')).to.equal('a***@ex***');
    });

    it('masks email with short domain', function () {
      expect(getMaskedEmail('@e')).to.equal('***@e***');
    });

    it('masks complex email addresses', function () {
      expect(
        getMaskedEmail('firstname.lastname@subdomain.example.com')
      ).to.equal('fir***@su***');
    });

    it('masks email with numbers in local part', function () {
      expect(getMaskedEmail('user123@example.com')).to.equal('use***@ex***');
    });

    it('masks email with no @', function () {
      expect(getMaskedEmail('notanemail')).to.equal('***');
    });
  });

  describe('getMaskedPostcode', function () {
    it('should return null when input is null', function () {
      expect(getMaskedPostcode(null as unknown as string)).to.equal(null);
    });

    it('should return undefined when input is undefined', function () {
      expect(getMaskedPostcode(undefined as unknown as string)).to.equal(
        undefined
      );
    });

    it('should return empty string when input is empty string', function () {
      expect(getMaskedPostcode('')).to.equal('');
    });

    it('should return fully masked value for a 1-character postcode', function () {
      expect(getMaskedPostcode('A')).to.equal('***');
    });

    it('should return fully masked value for a 2-character postcode', function () {
      expect(getMaskedPostcode('AB')).to.equal('***');
    });

    it('should return fully masked value for a 3-character postcode', function () {
      expect(getMaskedPostcode('AB1')).to.equal('***');
    });

    it('should mask a 4-character postcode keeping first 3 characters visible', function () {
      expect(getMaskedPostcode('AB12')).to.equal('AB1***');
    });

    it('should mask a standard UK postcode keeping first 3 characters visible', function () {
      expect(getMaskedPostcode('SW1A 1AA')).to.equal('SW1***');
    });

    it('should mask a long postcode keeping only the first 3 characters visible', function () {
      expect(getMaskedPostcode('EC1A1BB123')).to.equal('EC1***');
    });

    it('should handle postcodes with lowercase letters consistently', function () {
      expect(getMaskedPostcode('sw1a1aa')).to.equal('sw1***');
    });
  });

  describe('getCasesByNameAndRow', function () {
    const cases: any = [
      {
        case_id: 1234567890123456,
        appellant_name: 'Jane Smith',
        appeal_details: {
          benefit_type: 'UC',
          submitted_date: '2024-12-12',
          mrn_date: '2024-11-28',
        },
      },
      {
        case_id: 6543210987654321,
        appellant_name: 'Jane Smith',
        appeal_details: {
          benefit_type: 'PIP',
          submitted_date: '2025-01-05',
          mrn_date: '2024-12-20',
        },
      },
    ];

    beforeEach(function () {
      i18next.language = 'en';
    });

    it('groups rows by appellant name', function () {
      const result = getCasesByNameAndRow(cases);
      expect(Object.keys(result)).to.deep.equal(['Jane Smith']);
      expect(result['Jane Smith']).to.have.length(2);
    });

    it('returns an empty object when there are no cases', function () {
      expect(getCasesByNameAndRow(undefined as any)).to.deep.equal({});
    });

    it('labels every cell with its column header for the stacked layout', function () {
      const [row] = getCasesByNameAndRow(cases)['Jane Smith'];
      const { selectCase } = content.en;

      expect(row.map((cell) => cell.attributes?.['data-label'])).to.deep.equal([
        selectCase.appealReference,
        selectCase.benefit,
        selectCase.dateSubmitted,
        selectCase.mrnDate,
        selectCase.action,
      ]);
    });

    it('keeps the cell values alongside the labels', function () {
      const [row] = getCasesByNameAndRow(cases)['Jane Smith'];

      expect(row[0].text).to.equal('1234567890123456');
      expect(row[4].html).to.contain('caseId=1234567890123456');
    });
  });
});
