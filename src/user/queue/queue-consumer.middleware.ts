import {Injectable, NestMiddleware} from '@nestjs/common';
import {NextFunction} from 'connect';

import {AuthorizedHabitatModel} from '@warp-core/auth';
import {AllQueuesResolverService} from '@warp-core/user/queue/queue-resolver/all-queues-resolver.service';

@Injectable()
export class QueueConsumerMiddleware implements NestMiddleware {
	public constructor(
		private readonly habitatModel: AuthorizedHabitatModel,
		private readonly allQueuesResolver: AllQueuesResolverService,
	) {}

	public async use(
		req: Request,
		res: Response,
		next: NextFunction,
	): Promise<void> {
		if (this.habitatModel.id) {
			await this.allQueuesResolver.resolveQueue();
		}

		next();
	}
}
