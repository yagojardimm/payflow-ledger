import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class WalletsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyWallet(userId: string, page = 1, limit = 20) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));
    const skip = (safePage - 1) * safeLimit;

    const wallet = await this.prisma.wallet.findUnique({
      where: { userId },
    });

    if (!wallet) {
      throw new NotFoundException('Carteira não encontrada para este usuário.');
    }

    const [entries, totalEntries] = await Promise.all([
      this.prisma.ledgerEntry.findMany({
        where: { walletId: wallet.id },
        orderBy: { createdAt: 'desc' },
        skip,
        take: safeLimit,
        include: {
          transaction: {
            select: {
              id: true,
              type: true,
              status: true,
              description: true,
              createdAt: true,
            },
          },
        },
      }),
      this.prisma.ledgerEntry.count({ where: { walletId: wallet.id } }),
    ]);

    return {
      walletId: wallet.id,
      currency: wallet.currency,
      balanceCents: wallet.balanceCents,
      balanceFormatted: (wallet.balanceCents / 100).toFixed(2),
      statement: {
        items: entries,
        pagination: {
          page: safePage,
          limit: safeLimit,
          total: totalEntries,
          totalPages: Math.ceil(totalEntries / safeLimit),
        },
      },
    };
  }
}
