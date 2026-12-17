import {Test, TestingModule} from '@nestjs/testing';
import {when} from 'jest-when';

import {SumCapabilitiesService} from '@warp-core/core/utils';
import {CalculatedCapabilitiesModel} from '@warp-core/database/model/capability/calculated-capabilities.model';
import {CapabilitiesModel} from '@warp-core/database/model/capability/capabilities.model';
import {UnitBlueprintGlobalModel} from '@warp-core/database/model/unit/unit-blueprint-global.model';
import {UnitBlueprintPlayerModel} from '@warp-core/database/model/unit/unit-blueprint-player.model';
import {UnitInstanceModel} from '@warp-core/database/model/unit/unit-instance.model';
import {UnitBlueprintGlobalRepository} from '@warp-core/database/repository/unit-blueprint-global.repository';
import {UnitBlueprintPlayerRepository} from '@warp-core/database/repository/unit-blueprint-player.repository';
import {UnitInstanceRepository} from '@warp-core/database/repository/unit-instance.repository';
import {CalculateUnitInstanceCapabilitiesService} from '@warp-core/user/unit-instance/service/calculate-unit-instance-capabilities.service';

jest.mock('@warp-core/core/utils/capabilities/sum-capabilities.service');
jest.mock('@warp-core/database/repository/unit-blueprint-global.repository');
jest.mock('@warp-core/database/repository/unit-blueprint-player.repository');
jest.mock('@warp-core/database/repository/unit-instance.repository');

describe('Calculate unit instance capabilities service', () => {
	let calculateUnitInstanceCapabilitiesService: CalculateUnitInstanceCapabilitiesService;
	let sumCapabilitiesService: jest.Mocked<SumCapabilitiesService>;
	let unitInstanceRepository: jest.Mocked<UnitInstanceRepository>;
	let globalRepository: jest.Mocked<UnitBlueprintGlobalRepository>;
	let playerRepository: jest.Mocked<UnitBlueprintPlayerRepository>;

	function unitInstance(
		unitBlueprintPlayerId: number,
		globalCapabilities: CapabilitiesModel,
	): UnitInstanceModel {
		return {
			unitBlueprintPlayerId,
			getPlayerBlueprint: async (): Promise<unknown> => ({
				capabilities: null,
				getGlobalBlueprint: async (): Promise<unknown> => ({
					capabilities: globalCapabilities,
				}),
			}),
		} as unknown as UnitInstanceModel;
	}

	beforeEach(async () => {
		jest.clearAllMocks();

		const module: TestingModule = await Test.createTestingModule({
			providers: [
				CalculateUnitInstanceCapabilitiesService,
				SumCapabilitiesService,
				UnitInstanceRepository,
				UnitBlueprintGlobalRepository,
				UnitBlueprintPlayerRepository,
			],
		}).compile();

		calculateUnitInstanceCapabilitiesService = module.get(
			CalculateUnitInstanceCapabilitiesService,
		);
		sumCapabilitiesService = module.get(SumCapabilitiesService);
		unitInstanceRepository = module.get(UnitInstanceRepository);
		globalRepository = module.get(UnitBlueprintGlobalRepository);
		playerRepository = module.get(UnitBlueprintPlayerRepository);
	});

	describe('forUnitInstance', () => {
		it('should sum global blueprint capabilities with player blueprint bonuses', async () => {
			const globalCapabilities = {id: 1} as CapabilitiesModel;
			const bonusCapabilities = {id: 2} as CapabilitiesModel;
			const summed = new CalculatedCapabilitiesModel();
			const unitInstance = {
				getPlayerBlueprint: async (): Promise<unknown> => ({
					capabilities: bonusCapabilities,
					getGlobalBlueprint: async (): Promise<unknown> => ({
						capabilities: globalCapabilities,
					}),
				}),
			} as unknown as UnitInstanceModel;

			when(sumCapabilitiesService.sum)
				.expectCalledWith([globalCapabilities, bonusCapabilities])
				.mockResolvedValueOnce(summed);

			expect(
				await calculateUnitInstanceCapabilitiesService.forUnitInstance(
					unitInstance,
				),
			).toBe(summed);
		});
	});

	describe('forPlayerBlueprint', () => {
		it('should sum global blueprint capabilities with player blueprint bonuses', async () => {
			const globalCapabilities = {id: 1} as CapabilitiesModel;
			const bonusCapabilities = {id: 2} as CapabilitiesModel;
			const summed = new CalculatedCapabilitiesModel();
			const playerBlueprint = {
				capabilities: bonusCapabilities,
				getGlobalBlueprint: async (): Promise<unknown> => ({
					capabilities: globalCapabilities,
				}),
			} as unknown as UnitBlueprintPlayerModel;

			when(sumCapabilitiesService.sum)
				.expectCalledWith([globalCapabilities, bonusCapabilities])
				.mockResolvedValueOnce(summed);

			expect(
				await calculateUnitInstanceCapabilitiesService.forPlayerBlueprint(
					playerBlueprint,
				),
			).toBe(summed);
		});
	});

	describe('forHabitat', () => {
		it('should return empty array when habitat has no units', async () => {
			when(unitInstanceRepository.getAllUnitInstancesForHabitat)
				.expectCalledWith(5)
				.mockResolvedValueOnce([]);

			expect(
				await calculateUnitInstanceCapabilitiesService.forHabitat(5),
			).toEqual([]);
			expect(sumCapabilitiesService.sum).not.toHaveBeenCalled();
		});

		it('should return capabilities of every unit and calculate them once per player blueprint', async () => {
			const engineerCapabilities = {id: 1} as CapabilitiesModel;
			const tankCapabilities = {id: 2} as CapabilitiesModel;
			const engineerSummed = new CalculatedCapabilitiesModel();
			const tankSummed = new CalculatedCapabilitiesModel();
			const firstEngineer = unitInstance(10, engineerCapabilities);
			const secondEngineer = unitInstance(10, engineerCapabilities);
			const tank = unitInstance(20, tankCapabilities);

			when(unitInstanceRepository.getAllUnitInstancesForHabitat)
				.expectCalledWith(5)
				.mockResolvedValueOnce([firstEngineer, secondEngineer, tank]);
			when(sumCapabilitiesService.sum)
				.calledWith([engineerCapabilities, null])
				.mockResolvedValueOnce(engineerSummed);
			when(sumCapabilitiesService.sum)
				.calledWith([tankCapabilities, null])
				.mockResolvedValueOnce(tankSummed);

			expect(
				await calculateUnitInstanceCapabilitiesService.forHabitat(5),
			).toEqual([
				{unitInstance: firstEngineer, capabilities: engineerSummed},
				{unitInstance: secondEngineer, capabilities: engineerSummed},
				{unitInstance: tank, capabilities: tankSummed},
			]);
			expect(sumCapabilitiesService.sum).toHaveBeenCalledTimes(2);
		});
	});

	describe('forUnit', () => {
		it('should include player blueprint bonuses when habitat has the player blueprint', async () => {
			const summed = new CalculatedCapabilitiesModel();
			const globalCapabilities = {id: 1} as CapabilitiesModel;
			const bonusCapabilities = {id: 2} as CapabilitiesModel;

			when(playerRepository.getForHabitatAndGlobalBlueprint)
				.expectCalledWith(5, 'drill')
				.mockResolvedValueOnce({
					capabilities: bonusCapabilities,
					getGlobalBlueprint: async (): Promise<unknown> => ({
						capabilities: globalCapabilities,
					}),
				} as unknown as UnitBlueprintPlayerModel);
			when(sumCapabilitiesService.sum)
				.expectCalledWith([globalCapabilities, bonusCapabilities])
				.mockResolvedValueOnce(summed);

			expect(
				await calculateUnitInstanceCapabilitiesService.forUnit(5, 'drill'),
			).toBe(summed);
		});

		it('should use only global capabilities when habitat has no player blueprint', async () => {
			const summed = new CalculatedCapabilitiesModel();
			const globalCapabilities = {id: 1} as CapabilitiesModel;

			when(playerRepository.getForHabitatAndGlobalBlueprint)
				.expectCalledWith(5, 'drill')
				.mockResolvedValueOnce(null);
			when(globalRepository.getUnitById)
				.expectCalledWith('drill')
				.mockResolvedValueOnce({
					capabilities: globalCapabilities,
				} as UnitBlueprintGlobalModel);
			when(sumCapabilitiesService.sum)
				.expectCalledWith([globalCapabilities])
				.mockResolvedValueOnce(summed);

			expect(
				await calculateUnitInstanceCapabilitiesService.forUnit(5, 'drill'),
			).toBe(summed);
		});
	});
});
