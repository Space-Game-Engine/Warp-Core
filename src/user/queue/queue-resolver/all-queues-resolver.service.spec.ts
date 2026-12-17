import {Test, TestingModule} from '@nestjs/testing';

import {BuildingQueueElementModel} from '@warp-core/database/model/building-queue-element.model';
import {ResearchQueueElementModel} from '@warp-core/database/model/research-queue-element.model';
import {UnitQueueElementModel} from '@warp-core/database/model/unit-queue-element.model';
import {BuildingQueueHandlerService} from '@warp-core/user/queue/building-queue/building-queue-handler.service';
import {AllQueuesResolverService} from '@warp-core/user/queue/queue-resolver/all-queues-resolver.service';
import {ResearchQueueHandlerService} from '@warp-core/user/queue/research-queue/research-queue-handler.service';
import {UnitQueueHandlerService} from '@warp-core/user/queue/unit-queue/unit-queue-handler.service';

jest.mock(
	'@warp-core/user/queue/building-queue/building-queue-handler.service',
);
jest.mock(
	'@warp-core/user/queue/research-queue/research-queue-handler.service',
);
jest.mock('@warp-core/user/queue/unit-queue/unit-queue-handler.service');

describe('All queues resolver service', () => {
	let allQueuesResolver: AllQueuesResolverService;
	let buildingHandler: jest.Mocked<BuildingQueueHandlerService>;
	let researchHandler: jest.Mocked<ResearchQueueHandlerService>;
	let unitHandler: jest.Mocked<UnitQueueHandlerService>;
	let processed: string[];

	function element<T>(name: string, id: number, endTimeMs: number): T {
		return {id, name, endTime: new Date(endTimeMs)} as unknown as T;
	}

	beforeEach(async () => {
		jest.clearAllMocks();
		processed = [];

		const module: TestingModule = await Test.createTestingModule({
			providers: [
				AllQueuesResolverService,
				BuildingQueueHandlerService,
				ResearchQueueHandlerService,
				UnitQueueHandlerService,
			],
		}).compile();

		allQueuesResolver = module.get(AllQueuesResolverService);
		buildingHandler = module.get(BuildingQueueHandlerService);
		researchHandler = module.get(ResearchQueueHandlerService);
		unitHandler = module.get(UnitQueueHandlerService);

		for (const handler of [buildingHandler, researchHandler, unitHandler]) {
			handler.getUnresolvedQueueItems.mockResolvedValue([]);
			handler.processQueueElement.mockImplementation(
				async (queueElement: unknown) => {
					processed.push((queueElement as {name: string}).name);
				},
			);
		}
	});

	describe('resolveQueue', () => {
		it('should not process anything when there are no unresolved elements', async () => {
			await allQueuesResolver.resolveQueue();

			expect(buildingHandler.processQueueElement).not.toHaveBeenCalled();
			expect(researchHandler.processQueueElement).not.toHaveBeenCalled();
			expect(unitHandler.processQueueElement).not.toHaveBeenCalled();
		});

		it('should process elements of all queues in order of their end time', async () => {
			buildingHandler.getUnresolvedQueueItems.mockResolvedValue([
				element<BuildingQueueElementModel>('building-late', 1, 5000),
				element<BuildingQueueElementModel>('building-early', 2, 1000),
			]);
			researchHandler.getUnresolvedQueueItems.mockResolvedValue([
				element<ResearchQueueElementModel>('research', 1, 3000),
			]);
			unitHandler.getUnresolvedQueueItems.mockResolvedValue([
				element<UnitQueueElementModel>('unit', 1, 2000),
			]);

			await allQueuesResolver.resolveQueue();

			expect(processed).toEqual([
				'building-early',
				'unit',
				'research',
				'building-late',
			]);
		});

		it('should process buildings before research before units when elements end at the same time', async () => {
			buildingHandler.getUnresolvedQueueItems.mockResolvedValue([
				element<BuildingQueueElementModel>('building', 9, 1000),
			]);
			researchHandler.getUnresolvedQueueItems.mockResolvedValue([
				element<ResearchQueueElementModel>('research', 1, 1000),
			]);
			unitHandler.getUnresolvedQueueItems.mockResolvedValue([
				element<UnitQueueElementModel>('unit', 1, 1000),
			]);

			await allQueuesResolver.resolveQueue();

			expect(processed).toEqual(['building', 'research', 'unit']);
		});

		it('should process elements of the same queue by id when they end at the same time', async () => {
			unitHandler.getUnresolvedQueueItems.mockResolvedValue([
				element<UnitQueueElementModel>('unit-second', 2, 1000),
				element<UnitQueueElementModel>('unit-first', 1, 1000),
			]);

			await allQueuesResolver.resolveQueue();

			expect(processed).toEqual(['unit-first', 'unit-second']);
		});

		it('should process every element with the handler of its own queue', async () => {
			const building = element<BuildingQueueElementModel>('building', 1, 1000);
			const unit = element<UnitQueueElementModel>('unit', 1, 2000);
			buildingHandler.getUnresolvedQueueItems.mockResolvedValue([building]);
			unitHandler.getUnresolvedQueueItems.mockResolvedValue([unit]);

			await allQueuesResolver.resolveQueue();

			expect(buildingHandler.processQueueElement).toHaveBeenCalledWith(
				building,
			);
			expect(unitHandler.processQueueElement).toHaveBeenCalledWith(unit);
			expect(researchHandler.processQueueElement).not.toHaveBeenCalled();
		});

		it('should stop processing when one of the elements fails', async () => {
			buildingHandler.getUnresolvedQueueItems.mockResolvedValue([
				element<BuildingQueueElementModel>('building', 1, 1000),
			]);
			unitHandler.getUnresolvedQueueItems.mockResolvedValue([
				element<UnitQueueElementModel>('unit', 1, 2000),
			]);
			buildingHandler.processQueueElement.mockRejectedValueOnce(
				new Error('boom'),
			);

			await expect(allQueuesResolver.resolveQueue()).rejects.toThrow('boom');
			expect(unitHandler.processQueueElement).not.toHaveBeenCalled();
		});
	});
});
