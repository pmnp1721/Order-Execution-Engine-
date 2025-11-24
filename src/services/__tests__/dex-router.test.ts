import { MockDexRouter } from '../dex-router';
import { OrderRequest, DexProvider } from '../../types/order';

describe('MockDexRouter', () => {
  let router: MockDexRouter;

  beforeEach(() => {
    router = new MockDexRouter();
  });

  describe('getRaydiumQuote', () => {
    it('should return a valid Raydium quote', async () => {
      const request: OrderRequest = {
        userId: 'user1',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
      };

      const quote = await router.getRaydiumQuote(request);

      expect(quote.provider).toBe(DexProvider.RAYDIUM);
      expect(quote.price).toBeGreaterThan(0);
      expect(quote.fee).toBe(0.003);
      expect(quote.amountOut).toBeGreaterThan(0);
      expect(quote.liquidity).toBeGreaterThan(0);
    });

    it('should apply fee correctly to amountOut', async () => {
      const request: OrderRequest = {
        userId: 'user1',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
      };

      const quote = await router.getRaydiumQuote(request);
      const expectedAmountOut = request.amountIn * quote.price * (1 - quote.fee);

      expect(quote.amountOut).toBeCloseTo(expectedAmountOut, 2);
    });
  });

  describe('getMeteoraQuote', () => {
    it('should return a valid Meteora quote', async () => {
      const request: OrderRequest = {
        userId: 'user1',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
      };

      const quote = await router.getMeteoraQuote(request);

      expect(quote.provider).toBe(DexProvider.METEORA);
      expect(quote.price).toBeGreaterThan(0);
      expect(quote.fee).toBe(0.002);
      expect(quote.amountOut).toBeGreaterThan(0);
      expect(quote.liquidity).toBeGreaterThan(0);
    });
  });

  describe('getBestQuote', () => {
    it('should return the best quote between Raydium and Meteora', async () => {
      const request: OrderRequest = {
        userId: 'user1',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
      };

      const bestQuote = await router.getBestQuote(request);

      expect([DexProvider.RAYDIUM, DexProvider.METEORA]).toContain(bestQuote.provider);
      expect(bestQuote.amountOut).toBeGreaterThan(0);
    });

    it('should fetch quotes from both DEXs concurrently', async () => {
      const request: OrderRequest = {
        userId: 'user1',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
      };

      const startTime = Date.now();
      await router.getBestQuote(request);
      const endTime = Date.now();

      // Should take ~200ms (both quotes fetched in parallel) not ~400ms (sequential)
      expect(endTime - startTime).toBeLessThan(300);
    });
  });

  describe('executeSwap', () => {
    it('should execute swap and return txHash and executedPrice', async () => {
      const request: OrderRequest = {
        userId: 'user1',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
      };

      const result = await router.executeSwap(DexProvider.RAYDIUM, request, 150);

      expect(result.txHash).toMatch(/^0x[a-f0-9]{64}$/);
      expect(result.executedPrice).toBeGreaterThan(0);
    });

    it('should simulate realistic execution time (2-3 seconds)', async () => {
      const request: OrderRequest = {
        userId: 'user1',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
      };

      const startTime = Date.now();
      await router.executeSwap(DexProvider.METEORA, request, 150);
      const endTime = Date.now();

      const executionTime = endTime - startTime;
      expect(executionTime).toBeGreaterThanOrEqual(2000);
      expect(executionTime).toBeLessThan(4000);
    });
  });
});

