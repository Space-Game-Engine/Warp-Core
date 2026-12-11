import {Test, TestingModule} from '@nestjs/testing';
import {when} from 'jest-when';

import {AuthorizedHabitatModel} from '@warp-core/auth';
import {InternalEmitterError} from '@warp-core/core/utils/internal-exchange';
import {CalculatedCapabilitiesModel} from '@warp-core/database/model/capability/calculated-capabilities.model';
import {UnitBlueprintGlobalModel} from '@warp-core/database/model/unit/unit-blueprint-global.model';
import {
	BuildingZoneCapabilities,
	BuildingZoneEmitter,
} from '@warp-core/user/building-zone';
import {QueueValidationError} from '@warp-core/user/queue/core';
import {UnitQueueInputValidation} from '@warp-core/user/queue/unit-queue/input/validator/type';
import {UnitConstructionValidator} from '@warp-core/user/queue/unit-queue/input/validator/unit-construction.validator';
import {
	UnitInstanceCapabilities,
	UnitInstanceQueryEmitter,
} from '@warp-core/user/unit-instance';

jest.mock('@warp-core/user/building-zone/exchange/query/building-zone.emitter');
jest.mock(
	'@warp-core/user/unit-instance/exchange/query/unit-instance-query.emitter',
);
jest.mock('@warp-core/auth/payload/model/habitat.model');

describe('Unit construction validator', () => {
	let unitConstructionValidator: UnitConstructionValidator;
	let buildingZoneEmitter: jest.Mocked<BuildingZoneEmitter>;
	let unitInstanceEmitter: jest.Mocked<UnitInstanceQueryEmitter>;
	let habitatModel: AuthorizedHabitatModel;

	function capabilities(
		...buildableUnitIds: string[]
	): CalculatedCapabilitiesModel {
		return {
			construction: buildableUnitIds.length ? {buildableUnitIds} : null,
		} as CalculatedCapabilitiesModel;
	}

	function buildingsCapabilities(
		...items: CalculatedCapabilitiesModel[]
	): BuildingZoneCapabilities[] {
		return items.map(item => ({
			capabilities: item,
		})) as unknown as BuildingZoneCapabilities[];
	}

	function unitsCapabilities(
		...items: CalculatedCapabilitiesModel[]
	): UnitInstanceCapabilities[] {
		return items.map(item => ({
			capabilities: item,
		})) as unknown as UnitInstanceCapabilities[];
	}

	function validationInput(unitId: string): UnitQueueInputValidation {
		return {
			unit: {id: unitId} as UnitBlueprintGlobalModel,
			validationError: new QueueValidationError(),
		} as UnitQueueInputValidation;
	}

	beforeEach(async () => {
		jest.clearAllMocks();

		const module: TestingModule = await Test.createTestingModule({
			providers: [
				UnitConstructionValidator,
				BuildingZoneEmitter,
				UnitInstanceQueryEmitter,
				AuthorizedHabitatModel,
			],
		}).compile();

		unitConstructionValidator = module.get(UnitConstructionValidator);
		buildingZoneEmitter = module.get(BuildingZoneEmitter);
		unitInstanceEmitter = module.get(UnitInstanceQueryEmitter);
		habitatModel = module.get(AuthorizedHabitatModel);

		habitatModel.id = 5;
		when(buildingZoneEmitter.getCalculatedCapabilitiesForHabitat)
			.calledWith({habitatId: 5})
			.mockResolvedValue({data: [], error: undefined});
		when(unitInstanceEmitter.getCalculatedCapabilitiesForHabitat)
			.calledWith({habitatId: 5})
			.mockResolvedValue({data: [], error: undefined});
	});

	describe('validate', () => {
		it('should add error when nothing in the habitat is able to build the unit', async () => {
			const input = validationInput('engineer');

			await unitConstructionValidator.validate(input);

			expect(input.validationError.getResponse()).toEqual({
				unitId: [
					'Unit engineer cannot be built by any building or unit in that habitat.',
				],
			});
		});

		it('should add error when buildings and units have no construction capability', async () => {
			const input = validationInput('engineer');
			buildingZoneEmitter.getCalculatedCapabilitiesForHabitat.mockResolvedValueOnce(
				{data: buildingsCapabilities(capabilities()), error: undefined},
			);
			unitInstanceEmitter.getCalculatedCapabilitiesForHabitat.mockResolvedValueOnce(
				{data: unitsCapabilities(capabilities()), error: undefined},
			);

			await unitConstructionValidator.validate(input);

			expect(input.validationError.hasErrors()).toBe(true);
		});

		it('should pass validation when building is able to build the unit', async () => {
			const input = validationInput('engineer');
			buildingZoneEmitter.getCalculatedCapabilitiesForHabitat.mockResolvedValueOnce(
				{
					data: buildingsCapabilities(capabilities('engineer')),
					error: undefined,
				},
			);

			await unitConstructionValidator.validate(input);

			expect(input.validationError.hasErrors()).toBe(false);
		});

		it('should add error when building is able to build only other units', async () => {
			const input = validationInput('gun_turret');
			buildingZoneEmitter.getCalculatedCapabilitiesForHabitat.mockResolvedValueOnce(
				{
					data: buildingsCapabilities(capabilities('engineer')),
					error: undefined,
				},
			);

			await unitConstructionValidator.validate(input);

			expect(input.validationError.hasErrors()).toBe(true);
		});

		it('should pass validation when unit of the habitat is able to build the unit', async () => {
			const input = validationInput('gun_turret');
			unitInstanceEmitter.getCalculatedCapabilitiesForHabitat.mockResolvedValueOnce(
				{
					data: unitsCapabilities(capabilities(), capabilities('gun_turret')),
					error: undefined,
				},
			);

			await unitConstructionValidator.validate(input);

			expect(input.validationError.hasErrors()).toBe(false);
		});

		it('should throw error when building capabilities cannot be fetched', async () => {
			buildingZoneEmitter.getCalculatedCapabilitiesForHabitat.mockResolvedValueOnce(
				{data: undefined, error: {message: 'boom', trace: undefined}},
			);

			await expect(
				unitConstructionValidator.validate(validationInput('engineer')),
			).rejects.toThrow(InternalEmitterError);
		});

		it('should throw error when unit capabilities cannot be fetched', async () => {
			unitInstanceEmitter.getCalculatedCapabilitiesForHabitat.mockResolvedValueOnce(
				{data: undefined, error: {message: 'boom', trace: undefined}},
			);

			await expect(
				unitConstructionValidator.validate(validationInput('engineer')),
			).rejects.toThrow(InternalEmitterError);
		});
	});
});
