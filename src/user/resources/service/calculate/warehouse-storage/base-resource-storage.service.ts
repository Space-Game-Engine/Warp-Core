import {Injectable} from '@nestjs/common';

import {isStorageLinkedToResource} from '@warp-core/core/utils';
import {InternalEmitterError} from '@warp-core/core/utils/internal-exchange';
import {AddMechanic} from '@warp-core/core/utils/mechanics';
import {CalculatedCapabilitiesModel} from '@warp-core/database/model/capability/calculated-capabilities.model';
import {HabitatModel} from '@warp-core/database/model/habitat.model';
import {ResourceModel} from '@warp-core/database/model/resource/resource.model';
import {BuildingZoneEmitter} from '@warp-core/user/building-zone';
import {WarehouseStorageCalculationMechanic} from '@warp-core/user/resources/service/calculate/warehouse-storage/warehouse-storage-calculation-mechanic.interface';
import {UnitInstanceQueryEmitter} from '@warp-core/user/unit-instance';

@Injectable()
@AddMechanic(WarehouseStorageCalculationMechanic, 'base-resource-summary')
export class BaseResourceStorageService implements WarehouseStorageCalculationMechanic {
	constructor(
		private readonly buildingZoneEmitter: BuildingZoneEmitter,
		private readonly unitInstanceEmitter: UnitInstanceQueryEmitter,
	) {}

	public async calculateStorage(
		resource: ResourceModel,
		habitat: HabitatModel,
	): Promise<number> {
		const input = {habitatId: habitat.id};
		const [buildingZones, unitInstances] = await Promise.all([
			this.buildingZoneEmitter.getCalculatedCapabilitiesForHabitat(input),
			this.unitInstanceEmitter.getCalculatedCapabilitiesForHabitat(input),
		]);

		const error = buildingZones.error ?? unitInstances.error;
		if (error) {
			throw new InternalEmitterError(error.message);
		}

		return this.sumStorageForResource(resource, [
			...(buildingZones.data ?? []),
			...(unitInstances.data ?? []),
		]);
	}

	private sumStorageForResource(
		resource: ResourceModel,
		owners: {capabilities: CalculatedCapabilitiesModel}[],
	): number {
		let storagePerResource = 0;

		for (const {capabilities} of owners) {
			for (const storage of capabilities.storage) {
				if (isStorageLinkedToResource(storage, resource)) {
					storagePerResource += storage.amount;
				}
			}
		}

		return storagePerResource;
	}
}
