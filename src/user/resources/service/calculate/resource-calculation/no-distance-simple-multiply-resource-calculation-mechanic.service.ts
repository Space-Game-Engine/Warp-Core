import {Injectable} from '@nestjs/common';

import {InternalEmitterError} from '@warp-core/core/utils/internal-exchange';
import {AddMechanic} from '@warp-core/core/utils/mechanics';
import {CalculatedCapabilitiesModel} from '@warp-core/database/model/capability/calculated-capabilities.model';
import {HabitatResourceModel} from '@warp-core/database/model/resource/habitat-resource.model';
import {BuildingZoneEmitter} from '@warp-core/user/building-zone';
import {CalculationMechanic} from '@warp-core/user/resources/service/calculate/resource-calculation/calculation-mechanic.interface';
import {UnitInstanceQueryEmitter} from '@warp-core/user/unit-instance';

@Injectable()
@AddMechanic(CalculationMechanic, 'no-distance-simple-multiply')
export class NoDistanceSimpleMultiplyResourceCalculationMechanicService implements CalculationMechanic {
	constructor(
		private readonly buildingZoneEmitter: BuildingZoneEmitter,
		private readonly unitInstanceEmitter: UnitInstanceQueryEmitter,
	) {}

	public async getProductionRate(
		habitatResource: HabitatResourceModel,
	): Promise<number> {
		const input = {habitatId: habitatResource.habitatId};
		const [buildingZones, unitInstances] = await Promise.all([
			this.buildingZoneEmitter.getCalculatedCapabilitiesForHabitat(input),
			this.unitInstanceEmitter.getCalculatedCapabilitiesForHabitat(input),
		]);

		const error = buildingZones.error ?? unitInstances.error;
		if (error) {
			throw new InternalEmitterError(error.message);
		}

		return this.sumProductionRateForResource(habitatResource.resourceId, [
			...(buildingZones.data ?? []),
			...(unitInstances.data ?? []),
		]);
	}

	public async calculateCurrentResourceValue(
		habitatResource: HabitatResourceModel,
		secondsToCalculateResources: number,
	): Promise<number> {
		const productionRate = await this.getProductionRate(habitatResource);
		const lastlyCalculatedAmount = habitatResource.currentAmount;

		const producedResourcesInTime =
			productionRate * secondsToCalculateResources;

		return lastlyCalculatedAmount + producedResourcesInTime;
	}

	private sumProductionRateForResource(
		resourceId: string,
		owners: {capabilities: CalculatedCapabilitiesModel}[],
	): number {
		let productionRate = 0;

		for (const {capabilities} of owners) {
			for (const production of capabilities.production) {
				if (production.resourceId === resourceId) {
					productionRate += production.amount / production.interval;
				}
			}
		}

		return productionRate;
	}
}
