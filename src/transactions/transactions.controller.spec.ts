import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';
import { SqliteService } from '../database/sqlite.service';
import { UsersService } from '../users/users.service';
import { GamesService } from '../games/games.service';
import { GameKeyService } from '../game-key/game-key.service';
import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';

describe('TransactionsController (Unit & Integration Spec)', () => {
  let app: INestApplication;
  let sqliteService: SqliteService;
  let tempDir: string;
  let cwdSpy: ReturnType<typeof jest.spyOn>;

  beforeEach(async () => {
    // Gunakan direktori temporary agar database utama tidak terkontaminasi data test
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'boonese-test-'));
    cwdSpy = jest.spyOn(process, 'cwd').mockReturnValue(tempDir);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [TransactionsController],
      providers: [
        TransactionsService,
        SqliteService,
        UsersService,
        GamesService,
        GameKeyService,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    sqliteService = moduleFixture.get<SqliteService>(SqliteService);
  });

  afterEach(async () => {
    await app.close();
    cwdSpy.mockRestore();

    // Hapus database temporary setelah setiap test selesai
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('1. Successful Purchase Workflow: returns 201, key in body, and updates key status to SOLD', async () => {
    const validUserId = 2; // Regular user (user1) dari seedData
    const validGameId = 1; // Grand Theft Auto VI dari seedData

    const response = await request(app.getHttpServer())
      .post('/transactions/purchase')
      .send({ userId: validUserId, gameId: validGameId })
      .expect(201);

    // Pastikan response body mengembalikan activation key
    expect(response.body).toHaveProperty('transactionId');
    expect(response.body.game).toBe('Grand Theft Auto VI');
    expect(response.body.key).toBeDefined();
    expect(typeof response.body.key).toBe('string');

    // Verifikasi status key di database berubah menjadi 'SOLD'
    const updatedKey = await sqliteService.get<{ status: string }>(
      'SELECT status FROM game_keys WHERE key_code = ?',
      [response.body.key],
    );
    expect(updatedKey).toBeDefined();
    expect(updatedKey?.status).toBe('SOLD');

    // Verifikasi record transaksi baru tersimpan di tabel transactions
    const transactionRecord = await sqliteService.get<{
      id: number;
      user_id: number;
      game_id: number;
    }>('SELECT * FROM transactions WHERE id = ?', [response.body.transactionId]);
    expect(transactionRecord).toBeDefined();
    expect(transactionRecord?.user_id).toBe(validUserId);
    expect(transactionRecord?.game_id).toBe(validGameId);
  });

  it('2. Out of Stock Validation: rejects with 400 and creates no new transaction record', async () => {
    const validUserId = 2;
    const outOfStockGameId = 1;

    // Habiskan seluruh key AVAILABLE untuk gameId = 1
    await sqliteService.run(
      "UPDATE game_keys SET status = 'SOLD' WHERE game_id = ?",
      [outOfStockGameId],
    );

    const beforeTxCount = await sqliteService.get<{ count: number }>(
      'SELECT COUNT(*) as count FROM transactions',
    );

    // Kirim request pembelian pada game yang stoknya kosong
    const response = await request(app.getHttpServer())
      .post('/transactions/purchase')
      .send({ userId: validUserId, gameId: outOfStockGameId })
      .expect(400);

    expect(response.body.message).toContain(
      'No available game keys remaining for this game',
    );

    // Pastikan tidak ada record baru di tabel transactions
    const afterTxCount = await sqliteService.get<{ count: number }>(
      'SELECT COUNT(*) as count FROM transactions',
    );
    expect(afterTxCount?.count).toBe(beforeTxCount?.count);
  });

  it('3. Not Found Game: throws status 404 when game does not exist', async () => {
    const validUserId = 2;
    const nonExistentGameId = 99999;

    // Uji lewat endpoint purchase
    await request(app.getHttpServer())
      .post('/transactions/purchase')
      .send({ userId: validUserId, gameId: nonExistentGameId })
      .expect(404);
  });
});