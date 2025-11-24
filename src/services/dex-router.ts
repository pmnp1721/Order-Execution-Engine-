import { DexProvider, DexQuote, OrderRequest } from '../types/order';

/**
 * Mock DEX Router
 * Simulates fetching quotes from Raydium and Meteora
 * and selecting the best execution venue
 */
export class MockDexRouter {
  private basePrices: Map<string, number> = new Map();

  /**
   * Simulate network delay
   */
  private async sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get base price for a token pair (simulated)
   */
  private getBasePrice(tokenIn: string, tokenOut: string): number {
    const pair = `${tokenIn}-${tokenOut}`;
    if (!this.basePrices.has(pair)) {
      // Simulate base price between 0.5 and 2.0
      this.basePrices.set(pair, 0.5 + Math.random() * 1.5);
    }
    return this.basePrices.get(pair)!;
  }

  /**
   * Generate mock transaction hash
   */
  private generateMockTxHash(): string {
    return '0x' + Array.from({ length: 64 }, () => 
      Math.floor(Math.random() * 16).toString(16)
    ).join('');
  }

  /**
   * Fetch quote from Raydium
   */
  async getRaydiumQuote(request: OrderRequest): Promise<DexQuote> {
    // Simulate network delay (200ms)
    await this.sleep(200);

    const basePrice = this.getBasePrice(request.tokenIn, request.tokenOut);
    // Raydium price variance: 0.98 to 1.02 (2% variance)
    const price = basePrice * (0.98 + Math.random() * 0.04);
    const fee = 0.003; // 0.3% fee
    const amountOut = request.amountIn * price * (1 - fee);

    return {
      provider: DexProvider.RAYDIUM,
      price,
      fee,
      amountOut,
      liquidity: 1000000 + Math.random() * 500000, // Mock liquidity
    };
  }

  /**
   * Fetch quote from Meteora
   */
  async getMeteoraQuote(request: OrderRequest): Promise<DexQuote> {
    // Simulate network delay (200ms)
    await this.sleep(200);

    const basePrice = this.getBasePrice(request.tokenIn, request.tokenOut);
    // Meteora price variance: 0.97 to 1.02 (5% variance)
    const price = basePrice * (0.97 + Math.random() * 0.05);
    const fee = 0.002; // 0.2% fee
    const amountOut = request.amountIn * price * (1 - fee);

    return {
      provider: DexProvider.METEORA,
      price,
      fee,
      amountOut,
      liquidity: 800000 + Math.random() * 400000, // Mock liquidity
    };
  }

  /**
   * Compare quotes and select best DEX
   * Considers both price and liquidity
   */
  async getBestQuote(request: OrderRequest): Promise<DexQuote> {
    const [raydiumQuote, meteoraQuote] = await Promise.all([
      this.getRaydiumQuote(request),
      this.getMeteoraQuote(request),
    ]);

    // Select DEX with better effective price (considering fees)
    // Also consider liquidity for large orders
    const raydiumEffectivePrice = raydiumQuote.amountOut / request.amountIn;
    const meteoraEffectivePrice = meteoraQuote.amountOut / request.amountIn;

    if (raydiumEffectivePrice > meteoraEffectivePrice) {
      return raydiumQuote;
    } else if (meteoraEffectivePrice > raydiumEffectivePrice) {
      return meteoraQuote;
    } else {
      // If prices are equal, prefer higher liquidity
      return raydiumQuote.liquidity > meteoraQuote.liquidity
        ? raydiumQuote
        : meteoraQuote;
    }
  }

  /**
   * Execute swap on selected DEX
   */
  async executeSwap(
    provider: DexProvider,
    request: OrderRequest,
    expectedAmountOut: number
  ): Promise<{ txHash: string; executedPrice: number }> {
    // Simulate 2-3 second execution time
    const executionTime = 2000 + Math.random() * 1000;
    await this.sleep(executionTime);

    const basePrice = this.getBasePrice(request.tokenIn, request.tokenOut);
    // Simulate slight slippage (0.1% to 0.5%)
    const slippage = 0.001 + Math.random() * 0.004;
    const executedPrice = basePrice * (1 - slippage);
    const txHash = this.generateMockTxHash();

    return {
      txHash,
      executedPrice,
    };
  }
}

