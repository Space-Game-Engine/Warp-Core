import {Test, TestingModule} from '@nestjs/testing';
import {when} from 'jest-when';

import {BuildingQueueElementModel} from '@warp-core/database/model/building-queue-element.model';
import {CalculatedCapabilitiesModel} from '@warp-core/database/model/capability/calculated-capabilities.model';
import {HabitatResourceModel} from '@warp-core/database/model/resource/habitat-resource.model';
import {UnitQueueElementModel} from '@warp-core/database/model/unit-queue-element.model';
import {HabitatResourceRepository} from '@warp-core/database/repository/habitat-resource.repository';
import {prepareRepositoryMock} from '@warp-core/test/database/repository/prepare-repository-mock';
import {BuildingZoneEmitter} from '@warp-core/user/building-zone';
import {ResourceCalculatorService} from '@warp-core/user/resources/service/calculate/resource-calculator.service';
import {RecalculateResourcesOnQueueUpdate} from '@warp-core/user/resources/service/recalculate-resources-on-queue-update.service';
import {UnitInstanceQueryEmitter} from '@warp-core/user/unit-instance';

jest.mock('@warp-core/user/building-zone/exchange/query/building-zone.emitter');
jest.mock(
	'@warp-core/user/unit-instance/exchange/query/unit-instance-query.emitter',
);
jest.mock('@warp-core/database/repository/habitat-resource.repository');
jest.mock(
	'@warp-core/user/resources/service/calculate/resource-calculator.service',
);

describe('Add last calculation date for new resource producers', () => {
	let buildingZoneEmitter: jest.Mocked<BuildingZoneEmitter>;
	let habitatResourceRepository: jest.Mocked<HabitatResourceRepository>;
	let unitInstanceEmitter: jest.Mocked<UnitInstanceQueryEmitter>;
	let resourceCalculatorService: jest.Mocked<ResourceCalculatorService>;
	let recalculateResources: RecalculateResourcesOnQueueUpdate;

	const habitatId = 5;

	function prepareQueueElement(): BuildingQueueElementModel {
		return {
			endLevel: 5,
			buildingId: 'test',
			endTime: new Date(),
			getHabitatId: async (): Promise<number> => habitatId,
		} as BuildingQueueElementModel;
	}

	beforeAll(() => {
		prepareRepositoryMock(HabitatResourceRepository);
	});

	beforeEach(async () => {
		jest.clearAllMocks();

		const module: TestingModule = await Test.createTestingModule({
			providers: [
				BuildingZoneEmitter,
				HabitatResourceRepository,
				RecalculateResourcesOnQueueUpdate,
				ResourceCalculatorService,
				UnitInstanceQueryEmitter,
			],
		}).compile();

		buildingZoneEmitter = module.get(BuildingZoneEmitter);
		unitInstanceEmitter = module.get(UnitInstanceQueryEmitter);
		habitatResourceRepository = module.get(HabitatResourceRepository);
		resourceCalculatorService = module.get(ResourceCalculatorService);
		recalculateResources = module.get(RecalculateResourcesOnQueueUpdate);
	});

	describe('updateLastCalculationDateOnHabitatResource', () => {
		it('should do nothing when building does not produce anything at selected level', async () => {
			const queueElement = prepareQueueElement();

			when(buildingZoneEmitter.getCalculatedCapabilities)
				.expectCalledWith({habitatId, buildingId: 'test', level: 5})
				.mockResolvedValue({
					data: {
						production: [],
						storage: [],
					} as unknown as CalculatedCapabilitiesModel,
					error: undefined,
				});

			await recalculateResources.updateLastCalculationDateOnHabitatResource({
				queueElement,
			});

			expect(habitatResourceRepository.save).toHaveBeenCalledTimes(0);
			expect(
				resourceCalculatorService.calculateSingleResource,
			).toHaveBeenCalledTimes(0);
		});

		it('should update habitat resource when building produce resources', async () => {
			const queueElement = prepareQueueElement();

			const resources = [
				{resourceId: 'wood', lastCalculationTime: new Date(0)},
				{resourceId: 'coal', lastCalculationTime: new Date(0)},
			] as HabitatResourceModel[];

			when(buildingZoneEmitter.getCalculatedCapabilities)
				.expectCalledWith({habitatId, buildingId: 'test', level: 5})
				.mockResolvedValue({
					data: {
						production: [{resourceId: 'wood'}, {resourceId: 'coal'}],
						storage: [],
					} as unknown as CalculatedCapabilitiesModel,
					error: undefined,
				});

			when(habitatResourceRepository.getStoredHabitatResourcesByIds)
				.expectCalledWith(['wood', 'coal'], habitatId)
				.mockResolvedValue(resources);

			await recalculateResources.updateLastCalculationDateOnHabitatResource({
				queueElement,
			});

			expect(habitatResourceRepository.save).toHaveBeenCalledTimes(1);
			expect(
				resourceCalculatorService.calculateSingleResource,
			).toHaveBeenCalledTimes(2);
			for (const resource of resources) {
				expect(resource.lastCalculationTime).toBe(queueElement.endTime);
			}
		});

		it('should throw internal emitter error when capabilities cannot be fetched', async () => {
			const queueElement = prepareQueueElement();

			when(buildingZoneEmitter.getCalculatedCapabilities)
				.expectCalledWith({habitatId, buildingId: 'test', level: 5})
				.mockResolvedValue({
					data: undefined,
					error: {message: 'boom', trace: undefined},
				});

			await expect(
				recalculateResources.updateLastCalculationDateOnHabitatResource({
					queueElement,
				}),
			).rejects.toThrow('boom');
		});
	});

	describe('updateLastCalculationDateOnUnitProduction', () => {
		function prepareUnitQueueElement(): UnitQueueElementModel {
			return {
				unitId: 'drill',
				endTime: new Date(),
				getHabitatId: async (): Promise<number> => habitatId,
			} as UnitQueueElementModel;
		}

		it('should do nothing when unit does not produce anything', async () => {
			when(unitInstanceEmitter.getCalculatedCapabilitiesForUnit)
				.expectCalledWith({habitatId, unitId: 'drill'})
				.mockResolvedValue({
					data: {production: []} as unknown as CalculatedCapabilitiesModel,
					error: undefined,
				});

			await recalculateResources.updateLastCalculationDateOnUnitProduction({
				queueElement: prepareUnitQueueElement(),
			});

			expect(habitatResourceRepository.save).toHaveBeenCalledTimes(0);
		});

		it('should set calculation time to the end of queue element when unit produces resources', async () => {
			const queueElement = prepareUnitQueueElement();
			const resources = [
				{resourceId: 'coal', lastCalculationTime: new Date(0)},
			] as HabitatResourceModel[];

			when(unitInstanceEmitter.getCalculatedCapabilitiesForUnit)
				.expectCalledWith({habitatId, unitId: 'drill'})
				.mockResolvedValue({
					data: {
						production: [{resourceId: 'coal'}],
					} as unknown as CalculatedCapabilitiesModel,
					error: undefined,
				});
			when(habitatResourceRepository.getStoredHabitatResourcesByIds)
				.expectCalledWith(['coal'], habitatId)
				.mockResolvedValue(resources);

			await recalculateResources.updateLastCalculationDateOnUnitProduction({
				queueElement,
			});

			expect(
				resourceCalculatorService.calculateSingleResource,
			).toHaveBeenCalledWith(resources[0], queueElement.endTime);
			expect(resources[0].lastCalculationTime).toBe(queueElement.endTime);
			expect(habitatResourceRepository.save).toHaveBeenCalledWith(resources);
		});

		it('should not move calculation time back when resource was calculated after the queue element ended', async () => {
			const queueElement = prepareUnitQueueElement();
			const alreadyCalculated = {
				resourceId: 'coal',
				lastCalculationTime: new Date(queueElement.endTime.getTime() + 1000),
			} as HabitatResourceModel;
			const lastCalculationTime = alreadyCalculated.lastCalculationTime;
			const outdated = {
				resourceId: 'wood',
				lastCalculationTime: new Date(0),
			} as HabitatResourceModel;

			when(unitInstanceEmitter.getCalculatedCapabilitiesForUnit)
				.expectCalledWith({habitatId, unitId: 'drill'})
				.mockResolvedValue({
					data: {
						production: [{resourceId: 'coal'}, {resourceId: 'wood'}],
					} as unknown as CalculatedCapabilitiesModel,
					error: undefined,
				});
			when(habitatResourceRepository.getStoredHabitatResourcesByIds)
				.expectCalledWith(['coal', 'wood'], habitatId)
				.mockResolvedValue([alreadyCalculated, outdated]);

			await recalculateResources.updateLastCalculationDateOnUnitProduction({
				queueElement,
			});

			expect(alreadyCalculated.lastCalculationTime).toBe(lastCalculationTime);
			expect(
				resourceCalculatorService.calculateSingleResource,
			).toHaveBeenCalledTimes(1);
			expect(
				resourceCalculatorService.calculateSingleResource,
			).toHaveBeenCalledWith(outdated, queueElement.endTime);
			expect(habitatResourceRepository.save).toHaveBeenCalledWith([outdated]);
		});

		it('should throw internal emitter error when capabilities cannot be fetched', async () => {
			when(unitInstanceEmitter.getCalculatedCapabilitiesForUnit)
				.expectCalledWith({habitatId, unitId: 'drill'})
				.mockResolvedValue({
					data: undefined,
					error: {message: 'boom', trace: undefined},
				});

			await expect(
				recalculateResources.updateLastCalculationDateOnUnitProduction({
					queueElement: prepareUnitQueueElement(),
				}),
			).rejects.toThrow('boom');
		});
	});
});
