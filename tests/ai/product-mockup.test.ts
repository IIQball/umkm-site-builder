import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import OpenAI from 'openai';
import * as openaiModule from 'openai';
import { generateProductMockup } from '@/services/ai/product-mockup.service';
import { cloudinary } from '@/lib/cloudinary.server';
import { setOpenAIClientForTesting, resetOpenAIClient } from '@/lib/openai';

vi.mock('openai', async () => {
  const actual = await import('openai/index');
  const { vi: v } = await import('vitest');
  return {
    ...actual,
    default: actual.default,
    toFile: v.fn(actual.toFile),
  };
});

describe('ProductMockupService - generateProductMockup (bun:test)', () => {
  const mockEdit = vi.fn();
  const mockClient = {
    images: {
      edit: mockEdit,
    },
  } as unknown as OpenAI;

  let uploadSpy: ReturnType<typeof vi.spyOn>;
  const toFileSpy = openaiModule.toFile as ReturnType<typeof vi.fn>;

  beforeEach(() => {
    process.env.CLOUDINARY_NAME = 'test-cloud';
    process.env.CLOUDINARY_API_KEY = 'test-key';
    process.env.CLOUDINARY_SECRET = 'test-secret';
    mockEdit.mockReset();
    toFileSpy.mockClear();
    uploadSpy = vi.spyOn(cloudinary.uploader, 'upload');
    setOpenAIClientForTesting(mockClient);
  });

  afterEach(() => {
    uploadSpy.mockRestore();
    resetOpenAIClient();
  });

  describe('Happy path & Model Parameters', () => {
    it('processes image buffer via toFile, calls gpt-image-2.5-sunburst, uploads to Cloudinary, and returns structured DTO', async () => {
      const inputBuffer = Buffer.from('fake-product-raw-pixels');
      const fakeRenderedBase64 =
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

      mockEdit.mockResolvedValueOnce({
        created: 1729420000,
        data: [
          {
            b64_json: fakeRenderedBase64,
          },
        ],
        usage: {
          input_tokens: 140,
          output_tokens: 650,
          total_tokens: 790,
          input_tokens_details: { image_tokens: 40, text_tokens: 100 },
        },
      });

      uploadSpy.mockResolvedValueOnce({
        public_id: 'pinoka/mockups/mockup_sample_01',
        secure_url:
          'https://res.cloudinary.com/test-cloud/image/upload/v1/pinoka/mockups/mockup_sample_01.png',
        bytes: 10240,
      } as never);

      const prompt =
        'Clean minimalist cosmetic bottle mockup on stone pedestal with soft morning lighting';
      const result = await generateProductMockup(inputBuffer, prompt);

      // 1. Verify imageBuffer processed through toFile
      expect(toFileSpy).toHaveBeenCalledTimes(1);
      expect(toFileSpy).toHaveBeenCalledWith(
        inputBuffer,
        'product-input.png',
        expect.objectContaining({ type: 'image/png' })
      );

      // 2. Verify OpenAI client.images.edit payload
      expect(mockEdit).toHaveBeenCalledTimes(1);
      const editPayload = mockEdit.mock.calls[0][0];
      expect(editPayload.model).toBe('gpt-image-2.5-sunburst');
      expect(editPayload.prompt).toContain(prompt);
      expect(editPayload.prompt).toContain('LABEL DISCIPLINE & COMPOSITION');
      expect(editPayload.size).toBe('1024x1024');
      expect(editPayload.image).toBeDefined();

      const editOptions = mockEdit.mock.calls[0][1];
      expect(editOptions).toEqual({ timeout: 120000, maxRetries: 0 });

      // 3. Verify Cloudinary upload payload
      expect(uploadSpy).toHaveBeenCalledTimes(1);
      expect(uploadSpy).toHaveBeenCalledWith(
        `data:image/png;base64,${fakeRenderedBase64}`,
        { folder: 'pinoka/mockups', resource_type: 'image', format: 'webp' }
      );

      // 4. Verify structured DTO returned to caller
      expect(result).toEqual({
        imageUrl:
          'https://res.cloudinary.com/test-cloud/image/upload/v1/pinoka/mockups/mockup_sample_01.png',
        publicId: 'pinoka/mockups/mockup_sample_01',
        inputTokens: 140,
        outputTokens: 650,
      });
    });

    it('respects optional size parameter when custom size is provided', async () => {
      const inputBuffer = Buffer.from('test-buffer');
      mockEdit.mockResolvedValueOnce({
        created: 1729420000,
        data: [{ b64_json: 'test-base64-render' }],
        usage: { input_tokens: 200, output_tokens: 800 },
      });

      uploadSpy.mockResolvedValueOnce({
        public_id: 'pinoka/mockups/portrait_mockup',
        secure_url: 'https://res.cloudinary.com/test-cloud/image/upload/portrait.png',
        bytes: 15000,
      } as never);

      const result = await generateProductMockup(inputBuffer, 'Vertical packaging mockup', {
        size: '1024x1536',
      });

      const editPayload = mockEdit.mock.calls[0][0];
      expect(editPayload.size).toBe('1024x1536');
      expect(editPayload.model).toBe('gpt-image-2.5-sunburst');
      expect(result.imageUrl).toBe(
        'https://res.cloudinary.com/test-cloud/image/upload/portrait.png'
      );
    });

    it('defaults token counts to 0 when OpenAI response omits usage data', async () => {
      const inputBuffer = Buffer.from('test-buffer');
      mockEdit.mockResolvedValueOnce({
        created: 1729420000,
        data: [{ b64_json: 'test-base64-render' }],
      });

      uploadSpy.mockResolvedValueOnce({
        public_id: 'pinoka/mockups/default_tokens',
        secure_url: 'https://res.cloudinary.com/test-cloud/image/upload/default.png',
        bytes: 8000,
      } as never);

      const result = await generateProductMockup(inputBuffer, 'Organic tea pouch mockup');
      expect(result.inputTokens).toBe(0);
      expect(result.outputTokens).toBe(0);
    });
  });

  describe('Validation & Edge Cases', () => {
    it('throws error when image buffer is empty', async () => {
      const emptyBuffer = Buffer.alloc(0);

      await expect(generateProductMockup(emptyBuffer, 'Valid prompt')).rejects.toThrow(
        'Image buffer is required and cannot be empty'
      );

      expect(mockEdit).not.toHaveBeenCalled();
      expect(uploadSpy).not.toHaveBeenCalled();
    });

    it('throws error when image buffer is null or not a Buffer', async () => {
      await expect(generateProductMockup(null as unknown as Buffer, 'Valid prompt')).rejects.toThrow(
        'Image buffer is required and cannot be empty'
      );

      await expect(
        generateProductMockup('not-a-buffer' as unknown as Buffer, 'Valid prompt')
      ).rejects.toThrow('Image buffer is required and cannot be empty');
    });

    it('throws error when prompt is empty string or only whitespace', async () => {
      const inputBuffer = Buffer.from('non-empty-buffer');

      await expect(generateProductMockup(inputBuffer, '')).rejects.toThrow(
        'Prompt is required and cannot be empty'
      );

      await expect(generateProductMockup(inputBuffer, '    \n\t  ')).rejects.toThrow(
        'Prompt is required and cannot be empty'
      );

      expect(mockEdit).not.toHaveBeenCalled();
    });

    it('throws error when OpenAI response does not contain b64_json', async () => {
      const inputBuffer = Buffer.from('valid-image-data');
      mockEdit.mockResolvedValueOnce({
        created: 1729420000,
        data: [],
      });

      await expect(generateProductMockup(inputBuffer, 'Valid prompt')).rejects.toThrow(
        'OpenAI returned no image data in b64_json format'
      );

      expect(uploadSpy).not.toHaveBeenCalled();
    });

    it('throws error when OpenAI response item is empty', async () => {
      const inputBuffer = Buffer.from('valid-image-data');
      mockEdit.mockResolvedValueOnce({
        created: 1729420000,
        data: [{}],
      });

      await expect(generateProductMockup(inputBuffer, 'Valid prompt')).rejects.toThrow(
        'OpenAI returned no image data in b64_json format'
      );

      expect(uploadSpy).not.toHaveBeenCalled();
    });
  });

  describe('Cloudinary Failure Handling', () => {
    it('throws clean error when Cloudinary connection or upload fails', async () => {
      const inputBuffer = Buffer.from('valid-image-data');
      mockEdit.mockResolvedValueOnce({
        created: 1729420000,
        data: [{ b64_json: 'valid-base64-render' }],
        usage: { input_tokens: 100, output_tokens: 500 },
      });

      uploadSpy.mockRejectedValueOnce(new Error('Connection to Cloudinary timed out'));

      await expect(generateProductMockup(inputBuffer, 'Coffee cup mockup')).rejects.toThrow(
        'Cloudinary upload failed: Connection to Cloudinary timed out'
      );
    });
  });

  describe('OpenAI Error Handling', () => {
    it('handles content policy moderation error properly', async () => {
      const inputBuffer = Buffer.from('valid-image-data');
      const moderationError = new OpenAI.APIError(
        400,
        {
          message: 'Your request was rejected due to content moderation policies.',
          type: 'content_policy_violation',
          code: 'content_policy_violation',
        },
        'content_policy_violation',
        new Headers()
      );

      mockEdit.mockRejectedValueOnce(moderationError);

      await expect(generateProductMockup(inputBuffer, 'Unsafe prompt')).rejects.toThrow(
        /OpenAI API Error \[400\]:.*content moderation policies/i
      );

      expect(uploadSpy).not.toHaveBeenCalled();
    });

    it('handles rate limit and quota exhaustion error properly', async () => {
      const inputBuffer = Buffer.from('valid-image-data');
      const quotaError = new OpenAI.APIError(
        429,
        {
          message: 'You have exceeded your monthly quota.',
          type: 'insufficient_quota',
          code: 'insufficient_quota',
        },
        'insufficient_quota',
        new Headers()
      );

      mockEdit.mockRejectedValue(quotaError);

      await expect(generateProductMockup(inputBuffer, 'Valid prompt')).rejects.toThrow(
        /OpenAI API Error \[429\]:.*monthly quota/i
      );
    });

    it('handles unexpected non-Error values gracefully', async () => {
      const inputBuffer = Buffer.from('valid-image-data');
      mockEdit.mockRejectedValueOnce('Network pipe broken');

      await expect(generateProductMockup(inputBuffer, 'Valid prompt')).rejects.toThrow(
        'Unknown OpenAI error: Network pipe broken'
      );
    });
  });
});
