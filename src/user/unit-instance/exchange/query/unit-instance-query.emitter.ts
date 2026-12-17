import {Inject, Injectable} from '@nestjs/common';

import {
	InternalExchangeEmitter,
	QueryExchangeResponse,
} from '@warp-core/core/utils/internal-exchange';
import {CalculatedCapabilitiesModel} from '@warp-core/database/model/capability/calculated-capabilities.model';
import {UnitInstanceModel} from '@warp-core/database/model/unit/unit-instance.model';
import {UnitInstanceCapabilities} from '@warp-core/user/unit-instance/exchange/query/types';
import {UnitInstanceQueryNames} from '@warp-core/user/unit-instance/exchange/query/unit-instance-query.names';

@Injectable()
export class UnitInstanceQueryEmitter {
	constructor(
		@Inject(InternalExchangeEmitter)
		private readonly emitter: InternalExchangeEmitter,
	) {}

	/**
	 * Creates provided amount of unit instances in a habitat.
	 * Player blueprint of the unit is created together with the first instance.
	 */
	public createUnitInstances(input: {
		habitatId: number;
		unitId: string;
		amount: number;
	}): Promise<QueryExchangeResponse<UnitInstanceModel[]>> {
		return this.emitter.query<UnitInstanceModel[]>({
			eventName: UnitInstanceQueryNames.CreateUnitInstances,
			requestData: input,
		});
	}

	/**
	 * Effective capabilities which a unit of provided kind has in a habitat,
	 * also when the habitat does not have any instance of it yet.
	 */
	public getCalculatedCapabilitiesForUnit(input: {
		habitatId: number;
		unitId: string;
	}): Promise<QueryExchangeResponse<CalculatedCapabilitiesModel>> {
		return this.emitter.query<CalculatedCapabilitiesModel>({
			eventName: UnitInstanceQueryNames.GetCalculatedCapabilitiesForUnit,
			requestData: input,
		});
	}

	/**
	 * Effective capabilities of every unit instance in a habitat:
	 * global blueprint capabilities plus player blueprint bonuses.
	 */
	public getCalculatedCapabilitiesForHabitat(input: {
		habitatId: number;
	}): Promise<QueryExchangeResponse<UnitInstanceCapabilities[]>> {
		return this.emitter.query<UnitInstanceCapabilities[]>({
			eventName: UnitInstanceQueryNames.GetCalculatedCapabilitiesForHabitat,
			requestData: input,
		});
	}
}
