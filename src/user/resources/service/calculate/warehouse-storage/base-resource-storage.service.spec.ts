import {Test, TestingModule} from '@nestjs/testing';
import {when} from 'jest-when';

import {ResourceTypeEnum} from '@warp-core/database/enum/resource-type.enum';
import {StorageTypeEnum} from '@warp-core/database/enum/storage-type.enum';
import {HabitatModel} from '@warp-core/database/model/habitat.model';
import {ResourceModel} from '@warp-core/database/model/resource/resource.model';
import {
	BuildingZoneCapabilities,
	BuildingZoneEmitter,
} from '@warp-core/user/building-zone';
import {BaseResourceStorageService} from '@warp-core/user/resources/service/calculate/warehouse-storage/base-resource-storage.service';
import {
	UnitInstanceCapabilities,
	UnitInstanceQueryEmitter,
} from '@warp-core/user/unit-instance';

jest.mock('@warp-core/user/building-zone/exchange/query/building-zone.emitter');
jest.mock(
	'@warp-core/user/unit-instance/exchange/query/unit-instance-query.emitter',
);

describe('Base resource storage calculator', () => {
	let buildingZoneEmitter: jest.Mocked<BuildingZoneEmitter>;
	let unitInstanceEmitter: jest.Mocked<UnitInstanceQueryEmitter>;
	let calculateStorageService: BaseResourceStorageService;

	const habitatModel = {id: 1} as HabitatModel;
	const resourceToCheck = {
		id: 'wood',
		type: ResourceTypeEnum.CONSTRUCTION_RESOURCE,
	} as ResourceModel;

	type StorageEntry = {
		storageType: StorageTypeEnum;
		amount: number;
		resourceType?: ResourceTypeEnum;
		resourceId?: string;
	};

	function toCapabilitiesOwners(ownersStorage: StorageEntry[][]): unknown[] {
		return ownersStorage.map(storage => ({
			capabilities: {production: [], storage},
		}));
	}

	function mockStorage(
		zonesStorage: StorageEntry[][],
		unitsStorage: StorageEntry[][] = [],
	): void {
		when(buildingZoneEmitter.getCalculatedCapabilitiesForHabitat)
			.expectCalledWith({habitatId: habitatModel.id})
			.mockResolvedValue({
				data: toCapabilitiesOwners(zonesStorage) as BuildingZoneCapabilities[],
				error: undefined,
			});
		when(unitInstanceEmitter.getCalculatedCapabilitiesForHabitat)
			.expectCalledWith({habitatId: habitatModel.id})
			.mockResolvedValue({
				data: toCapabilitiesOwners(unitsStorage) as UnitInstanceCapabilities[],
				error: undefined,
			});
	}

	beforeEach(async () => {
		jest.clearAllMocks();
		const module: TestingModule = await Test.createTestingModule({
			providers: [
				BuildingZoneEmitter,
				UnitInstanceQueryEmitter,
				BaseResourceStorageService,
			],
		}).compile();

		buildingZoneEmitter = module.get(BuildingZoneEmitter);
		unitInstanceEmitter = module.get(UnitInstanceQueryEmitter);
		calculateStorageService = module.get(BaseResourceStorageService);
	});

	describe('calculateStorage', () => {
		it('should return 0 as resource storage when neither buildings nor units have storage', async () => {
			mockStorage([]);

			expect(
				await calculateStorageService.calculateStorage(
					resourceToCheck,
					habitatModel,
				),
			).toEqual(0);
		});

		it('should return storage amount when there is single storage for any resource', async () => {
			mockStorage([[{storageType: StorageTypeEnum.ANY_RESOURCE, amount: 50}]]);

			expect(
				await calculateStorageService.calculateStorage(
					resourceToCheck,
					habitatModel,
				),
			).toEqual(50);
		});

		it('should sum storage of different types when all of them accept the resource', async () => {
			mockStorage([
				[{storageType: StorageTypeEnum.ANY_RESOURCE, amount: 50}],
				[
					{
						storageType: StorageTypeEnum.ONE_TYPE_OF_RESOURCE,
						resourceType: ResourceTypeEnum.CONSTRUCTION_RESOURCE,
						amount: 100,
					},
					{
						storageType: StorageTypeEnum.ONE_KIND_OF_RESOURCE,
						resourceId: 'wood',
						amount: 25,
					},
				],
			]);

			expect(
				await calculateStorageService.calculateStorage(
					resourceToCheck,
					habitatModel,
				),
			).toEqual(175);
		});

		it('should skip storage that does not accept the resource', async () => {
			mockStorage([
				[
					{storageType: StorageTypeEnum.ANY_RESOURCE, amount: 50},
					{
						storageType: StorageTypeEnum.ONE_TYPE_OF_RESOURCE,
						resourceType: ResourceTypeEnum.ENERGY_RESOURCE,
						amount: 100,
					},
					{
						storageType: StorageTypeEnum.ONE_KIND_OF_RESOURCE,
						resourceId: 'coal',
						amount: 25,
					},
				],
			]);

			expect(
				await calculateStorageService.calculateStorage(
					resourceToCheck,
					habitatModel,
				),
			).toEqual(50);
		});

		it('should return unit storage when only units have storage', async () => {
			mockStorage(
				[],
				[[{storageType: StorageTypeEnum.ANY_RESOURCE, amount: 10}]],
			);

			expect(
				await calculateStorageService.calculateStorage(
					resourceToCheck,
					habitatModel,
				),
			).toEqual(10);
		});

		it('should add storage of every unit to storage of buildings', async () => {
			const unitStorage = [
				{storageType: StorageTypeEnum.ANY_RESOURCE, amount: 10},
				{
					storageType: StorageTypeEnum.ONE_KIND_OF_RESOURCE,
					resourceId: 'coal',
					amount: 25,
				},
			];
			mockStorage(
				[[{storageType: StorageTypeEnum.ANY_RESOURCE, amount: 50}]],
				[unitStorage, unitStorage],
			);

			expect(
				await calculateStorageService.calculateStorage(
					resourceToCheck,
					habitatModel,
				),
			).toEqual(70);
		});

		it('should throw internal emitter error when unit capabilities cannot be fetched', async () => {
			mockStorage([]);
			when(unitInstanceEmitter.getCalculatedCapabilitiesForHabitat)
				.expectCalledWith({habitatId: habitatModel.id})
				.mockResolvedValue({
					data: undefined,
					error: {message: 'unit boom', trace: undefined},
				});

			await expect(
				calculateStorageService.calculateStorage(resourceToCheck, habitatModel),
			).rejects.toThrow('unit boom');
		});

		it('should throw internal emitter error when building capabilities cannot be fetched', async () => {
			mockStorage([]);
			when(buildingZoneEmitter.getCalculatedCapabilitiesForHabitat)
				.expectCalledWith({habitatId: habitatModel.id})
				.mockResolvedValue({
					data: undefined,
					error: {message: 'boom', trace: undefined},
				});

			await expect(
				calculateStorageService.calculateStorage(resourceToCheck, habitatModel),
			).rejects.toThrow('boom');
		});
	});
});
