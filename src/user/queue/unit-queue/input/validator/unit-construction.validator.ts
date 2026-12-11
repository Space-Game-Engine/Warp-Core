import {Injectable} from '@nestjs/common';

import {AuthorizedHabitatModel} from '@warp-core/auth';
import {InternalEmitterError} from '@warp-core/core/utils/internal-exchange';
import {CalculatedCapabilitiesModel} from '@warp-core/database/model/capability/calculated-capabilities.model';
import {BuildingZoneEmitter} from '@warp-core/user/building-zone';
import {QueueItemValidatorInterface} from '@warp-core/user/queue/core';
import {UnitQueueInputValidation} from '@warp-core/user/queue/unit-queue/input/validator/type';
import {UnitInstanceQueryEmitter} from '@warp-core/user/unit-instance';

/**
 * Units are built thanks to the construction capability.
 * It can be provided by a building placed in the habitat or by a unit that belongs to the habitat.
 * Effective capabilities of both are calculated by the modules that own them.
 */
@Injectable()
export class UnitConstructionValidator implements QueueItemValidatorInterface<UnitQueueInputValidation> {
	constructor(
		private readonly buildingZoneEmitter: BuildingZoneEmitter,
		private readonly unitInstanceEmitter: UnitInstanceQueryEmitter,
		private readonly habitatModel: AuthorizedHabitatModel,
	) {}

	public async validate({
		unit,
		validationError,
	}: UnitQueueInputValidation): Promise<void> {
		const [buildingsCapabilities, unitsCapabilities] = await Promise.all([
			this.getBuildingsCapabilities(),
			this.getUnitsCapabilities(),
		]);

		const canBeBuilt = [...buildingsCapabilities, ...unitsCapabilities].some(
			capabilities =>
				capabilities.construction?.buildableUnitIds.includes(unit.id),
		);

		if (!canBeBuilt) {
			validationError.addError(
				'unitId',
				`Unit ${unit.id} cannot be built by any building or unit in that habitat.`,
			);
		}
	}

	private async getBuildingsCapabilities(): Promise<
		CalculatedCapabilitiesModel[]
	> {
		const {data, error} =
			await this.buildingZoneEmitter.getCalculatedCapabilitiesForHabitat({
				habitatId: this.habitatModel.id,
			});

		if (error) {
			throw new InternalEmitterError(error.message);
		}

		return (data ?? []).map(({capabilities}) => capabilities);
	}

	private async getUnitsCapabilities(): Promise<CalculatedCapabilitiesModel[]> {
		const {data, error} =
			await this.unitInstanceEmitter.getCalculatedCapabilitiesForHabitat({
				habitatId: this.habitatModel.id,
			});

		if (error) {
			throw new InternalEmitterError(error.message);
		}

		return (data ?? []).map(({capabilities}) => capabilities);
	}
}
