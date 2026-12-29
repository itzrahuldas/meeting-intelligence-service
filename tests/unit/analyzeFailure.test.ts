// ---------------------------------------------------------------------------
// tests/unit/analyzeFailure.test.ts — a failed AI call must not save anything
// ---------------------------------------------------------------------------

import { prismaMock } from '../setup';
import { meetingsService } from '../../src/modules/meetings/meetings.service';

const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

const meeting = {
  id: 'meeting-uuid-1',
  userId: 'user-uuid-1',
  transcript: [
    { timestamp: '00:00', speaker: 'Alice', text: 'Welcome to sprint planning.' },
    { timestamp: '00:15', speaker: 'Bob', text: 'I finished the auth module.' },
  ],
};

function expectNothingSaved() {
  expect(prismaMock.$transaction).not.toHaveBeenCalled();
  expect(prismaMock.meetingAnalysis.upsert).not.toHaveBeenCalled();
  expect(prismaMock.actionItem.deleteMany).not.toHaveBeenCalled();
  expect(prismaMock.actionItem.createMany).not.toHaveBeenCalled();
}

describe('analyzeMeeting when the AI call fails', () => {
  beforeEach(() => {
    prismaMock.meeting.findFirst.mockResolvedValue(meeting);
    // Let a save succeed, so the tests can only pass when no save is attempted.
    prismaMock.meetingAnalysis.upsert.mockResolvedValue({ id: 'analysis-uuid-1' });
    prismaMock.actionItem.findMany.mockResolvedValue([]);
  });

  it('should return a 502 error and save nothing when the provider responds with an error', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: () => Promise.resolve('No auth credentials found'),
    });

    await expect(meetingsService.analyzeMeeting(meeting.userId, meeting.id)).rejects.toMatchObject({
      statusCode: 502,
      code: 'AI_UNAVAILABLE',
    });
    expectNothingSaved();
  });

  it('should return a 502 error and save nothing when the provider cannot be reached', async () => {
    mockFetch.mockRejectedValueOnce(new Error('network down'));

    await expect(meetingsService.analyzeMeeting(meeting.userId, meeting.id)).rejects.toMatchObject({
      statusCode: 502,
      code: 'AI_UNAVAILABLE',
    });
    expectNothingSaved();
  });
});
