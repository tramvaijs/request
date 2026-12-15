/** @jest-environment jsdom */

jest.mock('./fetch', () => jest.requireActual('./fetch.browser'));

import createForm from './form';

describe('plugins/http/form in browsers', () => {
    it('uses browser FormData and appends fields and files', () => {
        const file = new File(['hello'], 'файл.txt', { type: 'text/plain' });
        const form = createForm({ key: ['one', 'two'], absent: null }, [file]);
        const uploaded = form.get('file');

        expect(uploaded).toBeInstanceOf(window.File);
        if (typeof uploaded === 'string') {
            throw new Error('Expected a file attachment');
        }

        expect(form).toBeInstanceOf(window.FormData);
        expect(form.getAll('key')).toEqual(['one', 'two']);
        expect(form.has('absent')).toBe(false);
        expect(uploaded.name).toBe(encodeURIComponent('файл.txt'));
        expect(uploaded.size).toBe(5);
        expect(uploaded.type).toBe('text/plain');
    });
});
