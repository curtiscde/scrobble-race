import { isValidUsername, parseQuery } from './validate';

const parse = (qs: string) => parseQuery(new URLSearchParams(qs));

describe('parseQuery', () => {
  describe('user.getinfo', () => {
    it('accepts a method and user', () => {
      expect(parse('method=user.getinfo&user=curtis_de')).toEqual({
        ok: true,
        query: { method: 'user.getinfo', user: 'curtis_de' },
      });
    });

    it('rejects from/to, which only apply to the weekly chart', () => {
      expect(parse('method=user.getinfo&user=bob&from=1&to=2')).toEqual({
        ok: false,
        error: 'from and to are only allowed for user.getweeklyartistchart',
      });
    });
  });

  describe('user.getweeklyartistchart', () => {
    it('accepts integer from < to', () => {
      expect(
        parse('method=user.getweeklyartistchart&user=bob&from=100&to=200'),
      ).toEqual({
        ok: true,
        query: {
          method: 'user.getweeklyartistchart',
          user: 'bob',
          from: 100,
          to: 200,
        },
      });
    });

    it.each([
      ['missing from', 'to=200'],
      ['missing to', 'from=100'],
      ['non-integer', 'from=1.5&to=200'],
      ['negative', 'from=-1&to=200'],
      ['not a number', 'from=abc&to=200'],
      ['from equal to to', 'from=200&to=200'],
      ['from after to', 'from=300&to=200'],
    ])('rejects %s', (_, range) => {
      const result = parse(
        `method=user.getweeklyartistchart&user=bob&${range}`,
      );
      expect(result).toEqual({
        ok: false,
        error: 'from and to must be whole numbers with from < to',
      });
    });
  });

  describe('method', () => {
    it.each([['method=user.getlovedtracks&user=bob'], ['user=bob']])(
      'rejects anything outside the allow-list (%s)',
      (qs) => {
        expect(parse(qs)).toEqual({
          ok: false,
          error: 'method must be user.getinfo or user.getweeklyartistchart',
        });
      },
    );
  });

  describe('user', () => {
    it('rejects a request with no user parameter', () => {
      expect(parse('method=user.getinfo')).toEqual({
        ok: false,
        error: 'user must be a valid Last.fm username',
      });
    });

    it.each(['ab', 'A1', 'rj', 'a-b_c', 'abcdefghijklmno'])(
      'accepts valid username %s',
      (user) => {
        expect(parse(`method=user.getinfo&user=${user}`).ok).toBe(true);
      },
    );

    it.each([
      ['missing', ''],
      ['too short', 'a'],
      ['too long', 'abcdefghijklmnop'],
      ['starting with a digit', '1abc'],
      ['with spaces', 'a%20b'],
      ['with other characters', 'a%26api_key%3Dx'],
    ])('rejects a username %s', (_, user) => {
      expect(parse(`method=user.getinfo&user=${user}`)).toEqual({
        ok: false,
        error: 'user must be a valid Last.fm username',
      });
    });
  });
});

describe('isValidUsername', () => {
  it.each(['rj', 'bob_1', 'A-b'])('accepts %s', (u) => {
    expect(isValidUsername(u)).toBe(true);
  });
  it.each(['', 'b', '1bob', 'bob smith', 'a'.repeat(16)])('rejects %p', (u) => {
    expect(isValidUsername(u)).toBe(false);
  });
});
